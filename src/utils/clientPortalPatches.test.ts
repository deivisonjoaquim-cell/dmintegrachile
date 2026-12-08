import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUDGET_ALLOWED_CLIENT_KEYS,
  CASE_ALLOWED_CLIENT_NPS_KEYS,
  CLIENT_ALLOWED_SELF_UPDATE_KEYS,
  FINANCIAL_RECORD_ALLOWED_CLIENT_KEYS,
  GENERATED_DOC_ALLOWED_CLIENT_KEYS,
  NOTIFICATION_ALLOWED_CLIENT_KEYS,
  USER_PROFILE_ALLOWED_SELF_UPDATE_KEYS,
  buildBudgetDecisionPatch,
  buildCaseNpsPatch,
  buildClientLgpdAcceptancePatch,
  buildClientNotificationReadPatch,
  buildClientPersonalDataPatch,
  buildFinancialReceiptPatch,
  buildGeneratedDocCanvasSignaturePatch,
  buildGeneratedDocPdfSignaturePatch,
  buildGeneratedDocReadConfirmPatch,
  buildUserBasicProfilePatch,
  computeBasicProfileCompleteness,
  mergeUserBasicProfileIntoClient,
  needsUserClientLinkSync,
} from './clientPortalPatches';
import { translateAppError } from '../services/errorService';

function assertOnlyAllowedKeys(patch: Record<string, unknown>, allowed: readonly string[]) {
  const allowedSet = new Set(allowed);
  for (const key of Object.keys(patch)) {
    assert.ok(
      allowedSet.has(key),
      `Campo "${key}" não é permitido pela regra affectedKeys().hasOnly([${allowed.join(', ')}])`,
    );
  }
}

test('client personal data and LGPD patches only contain allowed keys (no id/email/role)', () => {
  const personal = buildClientPersonalDataPatch({
    nomeCompleto: '  Maria Silva  ',
    whatsapp: '+55 11 99999-0000',
    enderecoCompleto: 'Rua das Flores, 123',
    profissao: 'Engenheira',
  });
  assertOnlyAllowedKeys(personal, CLIENT_ALLOWED_SELF_UPDATE_KEYS);
  assert.equal(personal.nomeCompleto, 'Maria Silva');
  assert.equal('id' in personal, false);
  assert.equal('email' in personal, false);

  const lgpd = buildClientLgpdAcceptancePatch('2.0');
  assertOnlyAllowedKeys(lgpd, CLIENT_ALLOWED_CLIENT_KEYS_OR_SELF());
  assert.equal(lgpd.lgpdAceito, true);
  assert.equal(lgpd.lgpdVersao, '2.0');
});

function CLIENT_ALLOWED_CLIENT_KEYS_OR_SELF() {
  return CLIENT_ALLOWED_SELF_UPDATE_KEYS;
}

test('full client & user basic profile patches enforce allowlists and compute completeness accurately', () => {
  const fullInput = {
    nomeCompleto: '  João Pedro Souza  ',
    whatsapp: '+55 (21) 98888-7777',
    cpf: '123.456.789-01',
    dataNascimento: '1990-05-14',
    estadoCivil: 'Casado(a)',
    nacionalidade: 'Brasileira',
    naturalidade: 'Rio de Janeiro - RJ',
    profissao: 'Desenvolvedor',
    escolaridade: 'Ensino Superior Completo',
    enderecoCompleto: 'Av. Atlântica, 500 - Rio de Janeiro/RJ',
    passaporteNumero: 'GC778899',
    passaporteValidade: '2030-08-01',
    preferenciaContato: 'WhatsApp' as const,
    contatoEmergencia: 'Ana Souza (+55 21 97777-6666)',
    objetivoChile: 'Residência Temporal – Acordo Mercosul',
    dataPrevistaMudanca: 'Outubro/2026',
  };

  const clientPatch = buildClientPersonalDataPatch(fullInput);
  assertOnlyAllowedKeys(clientPatch, CLIENT_ALLOWED_SELF_UPDATE_KEYS);
  assert.equal(clientPatch.cpf, '123.456.789-01');
  assert.deepEqual(clientPatch.passaporte, { numero: 'GC778899', validade: '2030-08-01' });
  assert.equal('portalLiberado' in clientPatch, false);
  assert.equal('role' in clientPatch, false);

  const userPatch = buildUserBasicProfilePatch(fullInput);
  assertOnlyAllowedKeys(userPatch, USER_PROFILE_ALLOWED_SELF_UPDATE_KEYS);
  assert.equal(userPatch.nome, 'João Pedro Souza');
  assert.equal(userPatch.passaporteNumero, 'GC778899');
  assert.equal('uid' in userPatch, false);
  assert.equal('email' in userPatch, false);
  assert.equal('role' in userPatch, false);
  assert.equal('status' in userPatch, false);

  const compFull = computeBasicProfileCompleteness(fullInput);
  assert.equal(compFull.percentage, 100);
  assert.equal(compFull.missingLabels.length, 0);

  const compPartial = computeBasicProfileCompleteness({ nomeCompleto: 'João Pedro' });
  assert.equal(compPartial.filled, 1);
  assert.ok(compPartial.missingLabels.includes('CPF'));
  assert.ok(compPartial.missingLabels.includes('WhatsApp'));
});

test('generatedDocuments client patches (read confirm, canvas/typed signature, PDF upload + SHA-256 audit meta) match firestore.rules allowlist', () => {
  const readPatch = buildGeneratedDocReadConfirmPatch('Maria Silva');
  assertOnlyAllowedKeys(readPatch, GENERATED_DOC_ALLOWED_CLIENT_KEYS);

  const canvasPatch = buildGeneratedDocCanvasSignaturePatch(
    'data:image/png;base64,iVBORw0KGgo=',
    '2026-11-27T12:00:00.000Z',
    {
      assinaturaMetodo: 'tipografica',
      assinadoPorNome: '  Maria Silva  ',
      assinadoPorEmail: 'MARIA@EXAMPLE.COM',
      assinadoPorDocumento: '123.456.789-00',
      assinaturaHashSha256: 'a'.repeat(64),
      assinaturaUserAgent: 'Mozilla/5.0',
      assinaturaAceiteTermo: true,
      confirmadoLeituraEm: '2026-11-27T12:00:00.000Z',
      confirmadoLeituraPor: 'Maria Silva',
    },
  );
  assertOnlyAllowedKeys(canvasPatch, GENERATED_DOC_ALLOWED_CLIENT_KEYS);
  assert.equal(canvasPatch.status, 'Assinado');
  assert.equal(canvasPatch.assinaturaMetodo, 'tipografica');
  assert.equal(canvasPatch.assinadoPorNome, 'Maria Silva');
  assert.equal(canvasPatch.assinadoPorEmail, 'maria@example.com');
  assert.equal(canvasPatch.assinaturaAceiteTermo, true);
  assert.equal(canvasPatch.confirmadoLeituraEm, '2026-11-27T12:00:00.000Z');
  assert.equal(canvasPatch.confirmadoLeituraPor, 'Maria Silva');

  const pdfPatch = buildGeneratedDocPdfSignaturePatch(
    '/uploads/contrato-assinado.pdf',
    '2026-11-27T12:05:00.000Z',
    {
      assinaturaMetodo: 'pdf_anexado',
      assinadoPorNome: 'Maria Silva',
      assinadoPorEmail: 'maria@example.com',
      assinaturaHashSha256: 'b'.repeat(64),
      assinaturaAceiteTermo: true,
    },
  );
  assertOnlyAllowedKeys(pdfPatch, GENERATED_DOC_ALLOWED_CLIENT_KEYS);
  assert.equal(pdfPatch.status, 'Assinado');
  assert.equal(pdfPatch.assinaturaMetodo, 'pdf_anexado');

  assert.throws(() => buildGeneratedDocCanvasSignaturePatch('invalid-url'));
});

test('budgets, financialRecords, notifications, and cases NPS patches match firestore.rules allowlists', () => {
  assertOnlyAllowedKeys(buildBudgetDecisionPatch('Aprovado'), BUDGET_ALLOWED_CLIENT_KEYS);
  assertOnlyAllowedKeys(buildFinancialReceiptPatch('/uploads/pix.png'), FINANCIAL_RECORD_ALLOWED_CLIENT_KEYS);
  assertOnlyAllowedKeys(buildClientNotificationReadPatch(), NOTIFICATION_ALLOWED_CLIENT_KEYS);

  const npsPatch = buildCaseNpsPatch(9, 'Ótimo atendimento!');
  assertOnlyAllowedKeys(npsPatch, CASE_ALLOWED_CLIENT_NPS_KEYS);
  assert.equal(npsPatch.npsNota, 5);
});

test('needsUserClientLinkSync detects missing or stale persisted clientId even when in-memory state differs', () => {
  const evalMissing = needsUserClientLinkSync({
    persistedUserClientId: undefined,
    persistedUserStatus: 'ativo',
    matchedClientId: 'cli_dm_01',
    matchedClientPortalLiberado: true,
    matchedClientArquivado: false,
    matchedClientUserId: undefined,
    authUid: 'uid_dm',
  });
  assert.equal(evalMissing.shouldBeActive, true);
  assert.equal(evalMissing.targetStatus, 'ativo');
  assert.equal(evalMissing.needsUserDocUpdate, true);
  assert.equal(evalMissing.needsClientUserIdUpdate, true);

  const evalSynced = needsUserClientLinkSync({
    persistedUserClientId: 'cli_dm_01',
    persistedUserStatus: 'ativo',
    matchedClientId: 'cli_dm_01',
    matchedClientPortalLiberado: true,
    matchedClientArquivado: false,
    matchedClientUserId: 'uid_dm',
    authUid: 'uid_dm',
  });
  assert.equal(evalSynced.needsUserDocUpdate, false);
  assert.equal(evalSynced.needsClientUserIdUpdate, false);
});

test('translateAppError never asks clients or users to click Sincronizar permissões or log in as deivisonjoaquim@gmail.com', () => {
  const errPayload = JSON.stringify({
    error: 'Missing or insufficient permissions.',
    operationType: 'update',
    path: 'clientNotifications/notif_123',
    authInfo: {
      userId: 'uid_dm',
      email: 'dmintegrachile@gmail.com',
      emailVerified: true,
    },
  });
  const friendly = translateAppError(new Error(errPayload), {
    source: 'portal-notifications',
    path: 'clientNotifications/notif_123',
  });
  assert.equal(friendly.category, 'firebase-permission');
  assert.equal(friendly.actionHint?.includes('Sincronizar permissões'), false);
  assert.equal(friendly.actionHint?.includes('deivisonjoaquim@gmail.com'), false);
  assert.equal(friendly.actionHint?.includes('sincronizadas automaticamente'), true);
});

test('mergeUserBasicProfileIntoClient copies only blank fields from user profile without overwriting CRM data', () => {
  const patch = mergeUserBasicProfileIntoClient(
    {
      nome: 'Joaquim Yahoo',
      whatsapp: '+55 11 98888-1111',
      cpf: '111.222.333-44',
      profissao: 'Advogado',
      passaporteNumero: 'BR998877',
      passaporteValidade: '2031-05-01',
      preferenciaContato: 'WhatsApp',
    },
    {
      nomeCompleto: 'Joaquim CRM Existente',
      whatsapp: '',
      cpf: '999.888.777-66',
      profissao: '   ',
      passaporte: { numero: '', emissao: '2021-05-01', validade: '' },
    },
  );

  assert.ok(patch);
  assert.equal('nomeCompleto' in patch, false);
  assert.equal('cpf' in patch, false);
  assert.equal(patch.whatsapp, '+55 11 98888-1111');
  assert.equal(patch.profissao, 'Advogado');
  assert.equal(patch.preferenciaContato, 'WhatsApp');
  assert.deepEqual(patch.passaporte, {
    emissao: '2021-05-01',
    numero: 'BR998877',
    validade: '2031-05-01',
  });

  const noop = mergeUserBasicProfileIntoClient(
    { nome: 'X', whatsapp: '+55 11 0000' },
    { nomeCompleto: 'Já Preenchido', whatsapp: '+55 21 9999' },
  );
  assert.equal(noop, null);
});

