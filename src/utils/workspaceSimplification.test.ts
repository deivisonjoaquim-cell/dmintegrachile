import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientPortalSimpleSummary,
  buildClientWorkflowChecklist,
  buildConsolidatedDashboardSignals,
  buildTeamDailyFocusItems,
  countSecondaryToolsAlerts,
  isSecondaryStaffToolActive,
} from './workspaceSimplification';

test('buildClientWorkflowChecklist highlights step 1 when contract is unsigned', () => {
  const result = buildClientWorkflowChecklist({
    basicProfileCompletenessPct: 90,
    needsLgpdAccept: false,
    unsignedDocsCount: 1,
    mandatoryDocsCount: 4,
    approvedDocsCount: 0,
    faltantesObrigatorios: 4,
    reprovedDocsCount: 0,
    pipelineStage: 2,
    statusSermig: 'Em preparo',
  });

  assert.equal(result.totalSteps, 4);
  assert.equal(result.completedCount, 0);
  assert.equal(result.currentStep.id, 'cadastro_contrato');
  assert.equal(result.steps[0].status, 'current');
  assert.equal(result.steps[0].targetTab, 'documentos');
  assert.equal(result.steps[0].targetDocsSection, 'oficiais');
  assert.equal(result.steps[1].status, 'upcoming');
});

test('buildClientWorkflowChecklist advances cleanly to step 2 (Documentos SERMIG) after contract & profile', () => {
  const result = buildClientWorkflowChecklist({
    basicProfileCompletenessPct: 100,
    needsLgpdAccept: false,
    unsignedDocsCount: 0,
    mandatoryDocsCount: 3,
    approvedDocsCount: 1,
    faltantesObrigatorios: 2,
    reprovedDocsCount: 0,
    pipelineStage: 3,
    statusSermig: 'Coleta de documentos',
  });

  assert.equal(result.completedCount, 1);
  assert.equal(result.currentStep.id, 'documentos_sermig');
  assert.equal(result.steps[0].status, 'done');
  assert.equal(result.steps[1].status, 'current');
  assert.match(result.steps[1].shortStatus, /Faltam 2 obrigatório/);
  assert.equal(result.steps[2].status, 'upcoming');
});

test('buildClientWorkflowChecklist marks steps 1-3 done when SERMIG protocol is in progress and highlights step 4', () => {
  const result = buildClientWorkflowChecklist({
    basicProfileCompletenessPct: 100,
    needsLgpdAccept: false,
    unsignedDocsCount: 0,
    mandatoryDocsCount: 3,
    approvedDocsCount: 3,
    faltantesObrigatorios: 0,
    reprovedDocsCount: 0,
    pipelineStage: 6,
    statusSermig: 'Em trâmite',
  });

  assert.equal(result.completedCount, 3);
  assert.equal(result.currentStep.id, 'visto_chegada');
  assert.equal(result.steps[0].status, 'done');
  assert.equal(result.steps[1].status, 'done');
  assert.equal(result.steps[2].status, 'done');
  assert.equal(result.steps[3].status, 'current');
});

test('buildTeamDailyFocusItems prioritizes critical urgencies, chat, docs, and caps at 4 items', () => {
  const items = buildTeamDailyFocusItems({
    isAssistente: false,
    criticalUrgenciesCount: 2,
    unreadChatCount: 1,
    docsToReviewCount: 3,
    slaBreachedLeadsCount: 2,
    newLeadsCount: 4,
    pendingSignaturesCount: 1,
    readyToFileCount: 1,
    firstReadyCaseId: 'case-1',
  });

  assert.equal(items.length, 4);
  assert.equal(items[0].id, 'focus_critical_urgencies');
  assert.equal(items[0].priority, 'critica');
  assert.equal(items[1].id, 'focus_unread_chat');
  assert.equal(items[2].id, 'focus_docs_review');
  assert.equal(items[3].id, 'focus_leads');
});

test('buildTeamDailyFocusItems hides commercial contracts and orphaned leads for assistente role', () => {
  const items = buildTeamDailyFocusItems({
    isAssistente: true,
    criticalUrgenciesCount: 0,
    orphanedClosedLeadsCount: 2,
    unreadChatCount: 0,
    docsToReviewCount: 1,
    slaBreachedLeadsCount: 0,
    newLeadsCount: 0,
    pendingSignaturesCount: 3,
    readyToFileCount: 1,
    firstReadyCaseId: 'case-ready',
  });

  assert.equal(items.some((i) => i.id === 'focus_signatures'), false);
  assert.equal(items.some((i) => i.id === 'focus_orphaned_leads'), false);
  assert.equal(items.some((i) => i.id === 'focus_ready_to_file'), true);

  const staffItems = buildTeamDailyFocusItems({
    isAssistente: false,
    criticalUrgenciesCount: 0,
    orphanedClosedLeadsCount: 2,
    unreadChatCount: 0,
    docsToReviewCount: 0,
    slaBreachedLeadsCount: 0,
    newLeadsCount: 0,
    pendingSignaturesCount: 0,
    readyToFileCount: 0,
  });
  assert.equal(staffItems[0]?.id, 'focus_orphaned_leads');
});

test('workspaceSimplification secondary helpers stay consistent', () => {
  assert.equal(isSecondaryStaffToolActive('simulador', 'ferramentas'), true);
  assert.equal(isSecondaryStaffToolActive('hoje', 'ferramentas'), false);
  assert.equal(
    countSecondaryToolsAlerts({ onlinePortalCount: 2, pendingPartnersCount: 1, pendingLegalCount: 3 }),
    6,
  );
  const summary = buildClientPortalSimpleSummary({
    pipelineStage: 3,
    pipelineTotal: 8,
    statusSermig: 'Em preparo',
    readinessPct: 50,
    faltantesObrigatorios: 2,
    pendingActionsCount: 2,
    isOrientativa: false,
  });
  assert.equal(summary.isAllClear, false);
  assert.match(summary.headlineStatus, /Faltam 2 documento/);
  const signals = buildConsolidatedDashboardSignals({
    isAssistente: false,
    onlineInClientPortalCount: 1,
    onlineNowCount: 2,
    pendingSignaturesCount: 0,
    legalPendingCount: 0,
    readyToFileCount: 0,
    stalledCasesCount: 0,
    unreadChatCount: 0,
    pendingPartnerProposalsCount: 0,
    newLeadsCount: 0,
  });
  assert.equal(signals.length, 1);
  assert.equal(signals[0].id, 'portal_online');
});

test('buildClientWorkflowChecklist does not falsely mark Documentos SERMIG done when 0 docs exist before protocol', () => {
  const result = buildClientWorkflowChecklist({
    basicProfileCompletenessPct: 100,
    needsLgpdAccept: false,
    unsignedDocsCount: 0,
    mandatoryDocsCount: 0,
    approvedDocsCount: 0,
    faltantesObrigatorios: 0,
    reprovedDocsCount: 0,
    pipelineStage: 4,
    statusSermig: 'Preparação Documental',
  });

  assert.equal(result.steps[0].status, 'done');
  assert.equal(result.steps[1].status, 'current');
  assert.equal(result.steps[1].shortStatus, 'Aguardando lista da equipe');
  assert.equal(result.steps[2].status, 'upcoming');
  assert.equal(result.currentStep.id, 'documentos_sermig');

  const summary = buildClientPortalSimpleSummary({
    pipelineStage: 4,
    pipelineTotal: 0,
    statusSermig: 'Preparação Documental',
    readinessPct: 0,
    faltantesObrigatorios: 0,
    pendingActionsCount: 0,
    isOrientativa: false,
  });
  assert.equal(summary.stepLabel, 'Etapa 4 de 15 · Preparação Documental');
});

