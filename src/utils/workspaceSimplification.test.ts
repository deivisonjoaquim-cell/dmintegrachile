import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientPortalSimpleSummary,
  buildConsolidatedDashboardSignals,
  countSecondaryToolsAlerts,
  isSecondaryStaffToolActive,
} from './workspaceSimplification';

test('isSecondaryStaffToolActive detects secondary tools and ignores primary hubs/admin tabs', () => {
  assert.equal(isSecondaryStaffToolActive('simulador', 'presenca'), true);
  assert.equal(isSecondaryStaffToolActive('config', 'presenca'), true);
  assert.equal(isSecondaryStaffToolActive('config', 'parceiros'), true);
  assert.equal(isSecondaryStaffToolActive('config', 'legal'), true);
  assert.equal(isSecondaryStaffToolActive('config', 'ferramentas'), true);
  assert.equal(isSecondaryStaffToolActive('config', 'apostila_apresentacoes'), true);

  // Primary daily / admin sections stay outside the secondary collapsible group
  assert.equal(isSecondaryStaffToolActive('hoje', 'presenca'), false);
  assert.equal(isSecondaryStaffToolActive('leads', 'legal'), false);
  assert.equal(isSecondaryStaffToolActive('config', 'prospeccao_b2b'), false);
  assert.equal(isSecondaryStaffToolActive('config', 'admin_lembretes'), false);
  assert.equal(isSecondaryStaffToolActive('config', 'admin_gov'), false);
});

test('countSecondaryToolsAlerts sums positive alert counts safely', () => {
  assert.equal(
    countSecondaryToolsAlerts({
      onlinePortalCount: 2,
      pendingPartnersCount: 1,
      pendingLegalCount: 3,
    }),
    6,
  );
  assert.equal(
    countSecondaryToolsAlerts({
      onlinePortalCount: -1,
      pendingPartnersCount: 0,
      pendingLegalCount: undefined,
    }),
    0,
  );
});

test('buildConsolidatedDashboardSignals orders active alerts cleanly and respects assistente RBAC', () => {
  const adminSignals = buildConsolidatedDashboardSignals({
    isAssistente: false,
    onlineInClientPortalCount: 2,
    onlineNowCount: 3,
    pendingSignaturesCount: 1,
    legalPendingCount: 2,
    readyToFileCount: 1,
    firstReadyCaseId: 'case-1',
    stalledCasesCount: 1,
    firstStalledCaseId: 'case-2',
    unreadChatCount: 3,
    pendingPartnerProposalsCount: 1,
    newLeadsCount: 4,
  });

  assert.equal(adminSignals.length, 8);
  assert.equal(adminSignals[0].id, 'portal_online');
  assert.equal(adminSignals[1].id, 'unread_chat');
  assert.equal(adminSignals[2].id, 'pending_signatures');

  const assistenteSignals = buildConsolidatedDashboardSignals({
    isAssistente: true,
    onlineInClientPortalCount: 2,
    onlineNowCount: 3,
    pendingSignaturesCount: 1,
    legalPendingCount: 2,
    readyToFileCount: 1,
    firstReadyCaseId: 'case-1',
    stalledCasesCount: 0,
    unreadChatCount: 1,
    pendingPartnerProposalsCount: 2,
    newLeadsCount: 0,
  });

  // Assistente only sees non-admin operational signals (chat + ready_to_file)
  assert.deepEqual(
    assistenteSignals.map((s) => s.id),
    ['unread_chat', 'ready_to_file'],
  );
});

test('buildClientPortalSimpleSummary produces clear human copy and clamped metrics', () => {
  const pendingSummary = buildClientPortalSimpleSummary({
    pipelineStage: 3,
    pipelineTotal: 8,
    statusSermig: 'Em análise documental',
    readinessPct: 62.6,
    faltantesObrigatorios: 2,
    pendingActionsCount: 3,
    isOrientativa: false,
  });

  assert.equal(pendingSummary.stepLabel, 'Etapa 3 de 8 · Em análise documental');
  assert.equal(pendingSummary.readinessPct, 63);
  assert.equal(pendingSummary.isAllClear, false);
  assert.match(pendingSummary.headlineStatus, /Faltam 2 documento\(s\) obrigatório\(s\)/);

  const clearSummary = buildClientPortalSimpleSummary({
    pipelineStage: 7,
    pipelineTotal: 8,
    statusSermig: 'Protocolado',
    readinessPct: 100,
    faltantesObrigatorios: 0,
    pendingActionsCount: 0,
    isOrientativa: true,
  });

  assert.equal(clearSummary.isAllClear, true);
  assert.match(clearSummary.headlineStatus, /pronto para seu protocolo no SERMIG/i);
});
