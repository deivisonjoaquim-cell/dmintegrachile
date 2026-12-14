import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  createDeduplicatedRecoveryRunner,
  isPermissionDeniedLike,
  shouldRetryPermissionError,
  shouldSuppressPermissionError,
} from './firestorePermissionRecovery';

describe('firestorePermissionRecovery — permission detection, suppression, and coalesced retry', () => {
  it('detects FirebaseError codes and message variants for permission-denied', () => {
    assert.equal(
      isPermissionDeniedLike({ code: 'permission-denied', message: 'Missing or insufficient permissions.' }),
      true,
    );
    assert.equal(
      isPermissionDeniedLike(new Error('FirebaseError: Missing or insufficient permissions.')),
      true,
    );
    assert.equal(
      isPermissionDeniedLike(new Error('Quota exceeded')),
      false,
    );
    assert.equal(isPermissionDeniedLike(null), false);
  });

  it('suppresses permission-denied bursts when no Firebase auth user is active (sign-out race)', () => {
    const err = { code: 'permission-denied', message: 'Missing or insufficient permissions.' };
    assert.equal(shouldSuppressPermissionError(err, false), true);
    assert.equal(shouldSuppressPermissionError(err, true), false);
    assert.equal(shouldSuppressPermissionError(new Error('network error'), false), false);
  });

  it('triggers exactly one automatic retry while signed in', () => {
    const err = new Error('Missing or insufficient permissions.');
    assert.equal(
      shouldRetryPermissionError({ err, hasActiveAuthUser: true, alreadyRetried: false }),
      true,
    );
    assert.equal(
      shouldRetryPermissionError({ err, hasActiveAuthUser: true, alreadyRetried: true }),
      false,
    );
    assert.equal(
      shouldRetryPermissionError({ err, hasActiveAuthUser: false, alreadyRetried: false }),
      false,
    );
  });

  it('coalesces concurrent recovery invocations into a single in-flight run', async () => {
    let calls = 0;
    const runner = createDeduplicatedRecoveryRunner(async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 15));
      return true;
    });

    const [a, b, c] = await Promise.all([runner(), runner(), runner()]);
    assert.equal(a, true);
    assert.equal(b, true);
    assert.equal(c, true);
    assert.equal(calls, 1);

    // Next invocation after settlement starts a fresh run
    const d = await runner();
    assert.equal(d, true);
    assert.equal(calls, 2);
  });

  it('keeps firestore.rules client-portal allow list aligned with ownership helpers across all 12 collections', () => {
    const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    assert.match(rules, /function isClientListingOwnPortal\(clientId\)/);
    assert.match(rules, /function isClientListingOwnActiveClient\(clientId\)/);

    const unlockedPortalCollections = [
      'dependents',
      'cases',
      'caseFinancials',
      'caseDocuments',
      'tasks',
      'deadlines',
      'appointments',
      'viabilityAssessments',
      'financialRecords',
      'clientNotifications',
    ];

    for (const col of unlockedPortalCollections) {
      const matchBlock = rules.match(new RegExp(`match \\/${col}\\/\\{[^}]+\\} \\{[\\s\\S]*?allow list:[^;]+;`));
      assert.ok(matchBlock, `Expected allow list rule for collection ${col}`);
      assert.match(
        matchBlock[0],
        /isClientListingOwnPortal\(existing\(\)\.clientId\)/,
        `Collection ${col} allow list should use isClientListingOwnPortal(existing().clientId)`,
      );
    }

    const preContractClientCollections = ['budgets', 'generatedDocuments'];
    for (const col of preContractClientCollections) {
      const matchBlock = rules.match(new RegExp(`match \\/${col}\\/\\{[^}]+\\} \\{[\\s\\S]*?allow list:[^;]+;`));
      assert.ok(matchBlock, `Expected allow list rule for collection ${col}`);
      assert.match(
        matchBlock[0],
        /isClientListingOwnActiveClient\(existing\(\)\.clientId\)/,
        `Collection ${col} allow list should use isClientListingOwnActiveClient(existing().clientId)`,
      );
    }
  });

  it('keeps budgets update resilient to idempotent retries, legacy modality, and direct non-inactive client owners while blocking assistente', () => {
    const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const budgetsBlock = rules.slice(
      rules.indexOf('match /budgets/{budgetId}'),
      rules.indexOf('match /financialRecords/{recordId}'),
    );

    assert.doesNotMatch(budgetsBlock, /isStaff\(\)/);
    assert.match(budgetsBlock, /isAdminOrConsultor\(\)/);
    assert.match(budgetsBlock, /isAuthorizedActiveClientFor\(existing\(\)\.clientId\)/);
    assert.match(budgetsBlock, /existing\(\)\.status in \['Enviado ao Cliente', 'Recusado'\]/);
    assert.match(budgetsBlock, /existing\(\)\.status == incoming\(\)\.status && incoming\(\)\.status in \['Aprovado', 'Recusado'\]/);
    assert.match(budgetsBlock, /isValidBudgetClientUpdate\(incoming\(\)\)/);

    assert.match(rules, /function isNotInactiveUserData\(u\)/);
    assert.match(rules, /function isAuthorizedActiveClientWithUser\(u, clientId\)[\s\S]*?isNotInactiveUserData\(u\)[\s\S]*?hasActiveClientRecord\(clientId\)/);
    assert.match(rules, /data\.modalidadeConsultoria == '' \|\| data\.modalidadeConsultoria in \['orientativa', 'completa'\]/);
  });

  it('keeps generatedDocuments client signing rules aligned with list access, single-diff validation, and safe error translation', () => {
    const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const genDocsBlock = rules.slice(
      rules.indexOf('match /generatedDocuments/{genDocId}'),
      rules.indexOf('match /fcmTokens/{tokenId}'),
    );

    assert.match(genDocsBlock, /isAuthorizedActiveClientFor\(existing\(\)\.clientId\)/);
    assert.match(genDocsBlock, /isValidGeneratedDocumentClientUpdate\(incoming\(\), existing\(\)\)/);
    assert.doesNotMatch(genDocsBlock, /motivoCancelamento/);
    assert.doesNotMatch(genDocsBlock, /isStaff\(\)/);

    const clientUpdateHelper = rules.slice(
      rules.indexOf('function isValidGeneratedDocumentClientUpdate(data, prev)'),
      rules.indexOf('function isValidClientNotificationClientUpdate(data)'),
    );
    const diffCalls = clientUpdateHelper.match(/data\.diff\(prev\)/g) || [];
    assert.equal(diffCalls.length, 1, 'isValidGeneratedDocumentClientUpdate should compute data.diff(prev) exactly once');
    assert.match(clientUpdateHelper, /changed\.hasOnly\(\[/);
    assert.match(clientUpdateHelper, /\(!\('status' in changed\) \|\| data\.status == 'Assinado'\)/);

    const clientSelfUpdateHelper = rules.slice(
      rules.indexOf('function isValidClientSelfUpdate(data, prev)'),
      rules.indexOf('function isValidCaseClientNpsUpdate(data)'),
    );
    const selfDiffCalls = clientSelfUpdateHelper.match(/data\.diff\(prev\)/g) || [];
    assert.equal(selfDiffCalls.length, 1, 'isValidClientSelfUpdate should compute data.diff(prev) exactly once');

    const userSelfUpdateHelper = rules.slice(
      rules.indexOf('function isValidUserSelfBasicProfileUpdate(data, prev)'),
      rules.indexOf('function isValidEmpresaConfig(data)'),
    );
    const userSelfDiffCalls = userSelfUpdateHelper.match(/data\.diff\(prev\)/g) || [];
    assert.equal(userSelfDiffCalls.length, 1, 'isValidUserSelfBasicProfileUpdate should compute data.diff(prev) exactly once');

    // Keep primitive validators low-expression (single map.get lookup) to stay well below Firestore's 1,000 CEL expression runtime limit
    assert.match(rules, /function isOptString\(data, field, maxLen\) \{\s*let v = data\.get\(field, null\);/);

    // Keep client self-update / signing branches evaluated BEFORE staff/admin full-schema checks so clients never exhaust CEL budget
    const usersBlock = rules.slice(
      rules.indexOf('match /users/{uid}'),
      rules.indexOf('match /config/{docId}'),
    );
    const usersUpdateBlock = usersBlock.slice(usersBlock.indexOf('allow update:'));
    assert.ok(
      usersUpdateBlock.indexOf('isValidUserSelfBasicProfileUpdate') < usersUpdateBlock.indexOf('isValidUser(incoming())'),
      'users allow update must check isValidUserSelfBasicProfileUpdate before isValidUser(incoming())',
    );

    const clientsBlock = rules.slice(
      rules.indexOf('match /clients/{clientId}'),
      rules.indexOf('match /dependents/{depId}'),
    );
    const clientsUpdateBlock = clientsBlock.slice(clientsBlock.indexOf('allow update:'));
    assert.ok(
      clientsUpdateBlock.indexOf('isValidClientSelfUpdate') < clientsUpdateBlock.indexOf('isAdminOrConsultor()'),
      'clients allow update must check isValidClientSelfUpdate before isAdminOrConsultor()',
    );

    const genDocsUpdateBlock = genDocsBlock.slice(genDocsBlock.indexOf('allow update:'));
    assert.ok(
      genDocsUpdateBlock.indexOf('isValidGeneratedDocumentClientUpdate') < genDocsUpdateBlock.indexOf('isAdminOrConsultor()'),
      'generatedDocuments allow update must check client signing branch before isAdminOrConsultor()',
    );

    assert.match(
      rules,
      /function hasActiveClientForAuth\(clientId\)[\s\S]*?clientId == request\.auth\.uid && hasActiveClientRecordForId\(request\.auth\.uid\)/,
    );
    assert.match(
      rules,
      /function hasUnlockedClientForAuth\(clientId\)[\s\S]*?clientId == request\.auth\.uid && hasUnlockedClientPortalForId\(request\.auth\.uid\)/,
    );

    const modalSource = readFileSync(
      resolve(process.cwd(), 'src/components/contracts/ContractSignatureModal.tsx'),
      'utf8',
    );
    assert.match(modalSource, /translateAppError\(err,/);
  });
});

