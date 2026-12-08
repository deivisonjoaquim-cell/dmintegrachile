import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AccessDeniedLog, Client, UserProfile } from '../types/domain';
import {
  crossCheckAccessDeniedWithLiveRecords,
  diagnoseAccessDeniedAttempt,
  parseFirestoreTargetPath,
} from './accessDeniedDiagnostics';

describe('accessDeniedDiagnostics', () => {
  it('parses target paths into collection and document id', () => {
    assert.deepEqual(parseFirestoreTargetPath('/clients/cli_123/'), {
      targetPath: 'clients/cli_123',
      targetCollection: 'clients',
      targetDocId: 'cli_123',
    });
    assert.deepEqual(parseFirestoreTargetPath(''), {
      targetPath: 'desconhecido',
      targetCollection: 'desconhecido',
      targetDocId: '',
    });
  });

  it('classifies missing or inactive users record as tabela_usuarios', () => {
    const verdict = diagnoseAccessDeniedAttempt({
      actorUid: 'u_inactive',
      actorEmail: 'cliente@yahoo.com.br',
      emailVerified: false,
      authProvider: 'password',
      userRole: 'cliente',
      userStatus: 'inativo',
      operation: 'update',
      targetPath: 'clients/cli_1',
    });

    assert.equal(verdict.conflictOrigin, 'tabela_usuarios');
    assert.equal(verdict.severity, 'critica');
    assert.ok(verdict.probableCause.includes('INATIVA'));
  });

  it('classifies mismatched users.clientId vs clients/{id} as vinculo_cliente', () => {
    const verdict = diagnoseAccessDeniedAttempt({
      actorUid: 'u_cli_1',
      actorEmail: 'joaquim@yahoo.com.br',
      emailVerified: false,
      authProvider: 'password',
      userRole: 'cliente',
      userStatus: 'ativo',
      userClientId: 'cli_old',
      portalClientId: 'cli_new',
      portalClientUserId: 'u_cli_1',
      portalClientUnlocked: true,
      operation: 'update',
      targetPath: 'clients/cli_new',
    });

    assert.equal(verdict.conflictOrigin, 'vinculo_cliente');
    assert.ok(verdict.probableCause.includes('cli_old'));
  });

  it('classifies unverified staff account as sessao_email', () => {
    const verdict = diagnoseAccessDeniedAttempt({
      actorUid: 'u_staff',
      actorEmail: 'consultor@dmintegra.cl',
      emailVerified: false,
      authProvider: 'password',
      userRole: 'consultor',
      userStatus: 'ativo',
      operation: 'list',
      targetPath: 'clients',
    });

    assert.equal(verdict.conflictOrigin, 'sessao_email');
    assert.equal(verdict.severity, 'critica');
  });

  it('classifies assistant accessing financial collection as escopo_papel', () => {
    const verdict = diagnoseAccessDeniedAttempt({
      actorUid: 'u_assist',
      actorEmail: 'assistente@dmintegra.cl',
      emailVerified: true,
      authProvider: 'google',
      userRole: 'assistente',
      userStatus: 'ativo',
      operation: 'list',
      targetPath: 'financialRecords',
    });

    assert.equal(verdict.conflictOrigin, 'escopo_papel');
  });

  it('classifies valid user + valid client link hitting permission-denied as regra_rls', () => {
    const verdict = diagnoseAccessDeniedAttempt({
      actorUid: 'u_cli_ok',
      actorEmail: 'joaquim90545@yahoo.com.br',
      emailVerified: false,
      authProvider: 'password',
      userRole: 'cliente',
      userStatus: 'ativo',
      userClientId: 'cli_ok',
      portalClientId: 'cli_ok',
      portalClientUserId: 'u_cli_ok',
      portalClientUnlocked: true,
      operation: 'update',
      targetPath: 'clients/cli_ok',
    });

    assert.equal(verdict.conflictOrigin, 'regra_rls');
    assert.equal(verdict.severity, 'critica');
    assert.ok(verdict.probableCause.includes('firestore.rules'));
  });

  it('cross-checks saved denial logs against live users and clients and reports drift', () => {
    const savedLog: AccessDeniedLog = {
      id: 'adl_1',
      actorUid: 'u_cli_1',
      actorEmail: 'joaquim90545@yahoo.com.br',
      emailVerified: false,
      authProvider: 'password',
      userRole: 'cliente',
      userStatus: 'ativo',
      userClientId: '',
      operation: 'update',
      targetPath: 'clients/cli_1',
      targetCollection: 'clients',
      targetDocId: 'cli_1',
      originRoute: '/portal',
      source: 'portal-client-save',
      errorCode: 'permission-denied',
      errorSummary: 'Missing or insufficient permissions.',
      conflictOrigin: 'vinculo_cliente',
      probableCause: 'Vínculo ausente',
      recommendedAction: 'Vincular cliente',
      createdAt: '2026-06-01T12:00:00.000Z',
    };

    const liveUsers: UserProfile[] = [
      {
        uid: 'u_cli_1',
        nome: 'Joaquim',
        email: 'joaquim90545@yahoo.com.br',
        role: 'cliente',
        status: 'ativo',
        clientId: 'cli_1',
      },
    ];

    const liveClients = [
      {
        id: 'cli_1',
        nomeCompleto: 'Joaquim',
        email: 'joaquim90545@yahoo.com.br',
        userId: 'u_cli_1',
        portalLiberado: true,
      } as Client,
    ];

    const result = crossCheckAccessDeniedWithLiveRecords(savedLog, liveUsers, liveClients);
    assert.equal(result.liveUser?.clientId, 'cli_1');
    assert.equal(result.liveClient?.id, 'cli_1');
    assert.equal(result.liveVerdict.conflictOrigin, 'regra_rls');
    assert.ok(result.driftNotes.some((n) => n.includes('clientId mudou')));
  });
});
