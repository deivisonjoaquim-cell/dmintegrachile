import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCaseWhatsAppSummary,
  evaluateCaseProcessState,
} from './caseProcessPlaybook';
import type {
  Case,
  CaseDocument,
  Client,
  CommunicationLog,
  Deadline,
  GeneratedDocument,
  Task,
  ViabilityAssessment,
} from '../types/domain';

function makeCase(overrides: Partial<Case> = {}): Case {
  return {
    id: 'case_1',
    clientId: 'cli_1',
    titulo: 'Visto Mercosul — Marina Silva',
    tipoServico: 'Residência Temporal',
    etapaPipeline: 3,
    statusSermig: 'Não protocolado',
    prioridade: 'Alta',
    portalLiberado: true,
    relatorioViabilidadeLiberado: false,
    ...overrides,
  } as unknown as Case;
}

function makeClient(overrides: Partial<Client> = {}): Client {
  return {
    id: 'cli_1',
    nomeCompleto: 'Marina Silva',
    email: 'marina@example.com',
    whatsapp: '5511999999999',
    portalLiberado: true,
    statusAcessoPortal: 'Liberado',
    ...overrides,
  } as unknown as Client;
}

test('evaluateCaseProcessState prioritizes overdue deadlines and SERMIG requerimento first', () => {
  const pastDate = new Date(Date.now() - 2 * 86400_000).toISOString().slice(0, 10);
  const stateOverdue = evaluateCaseProcessState({
    caseItem: makeCase({ etapaPipeline: 8, statusSermig: 'Em trâmite' }),
    client: makeClient(),
    docs: [],
    tasks: [],
    deadlines: [
      {
        id: 'dl1',
        caseId: 'case_1',
        titulo: 'Resposta SERMIG',
        tipo: 'Resposta Requerimento/Recurso',
        dataLimite: pastDate,
        concluido: false,
      } as unknown as Deadline,
    ],
  });
  assert.equal(stateOverdue.nextAction.severity, 'critical');
  assert.equal(stateOverdue.overdueDeadlinesCount, 1);
  assert.equal(stateOverdue.rowBadgeTone, 'critical');

  const stateRequerimento = evaluateCaseProcessState({
    caseItem: makeCase({
      etapaPipeline: 8,
      statusSermig: 'Requerimento de documentos',
      prazoRequerimento: '2026-12-20',
    }),
    client: makeClient(),
    docs: [],
    tasks: [],
    deadlines: [],
  });
  assert.equal(stateRequerimento.nextAction.severity, 'critical');
  assert.equal(stateRequerimento.nextAction.kind, 'review_docs');
  assert.equal(stateRequerimento.rowBadgeLabel, 'Requerimento SERMIG');
});

test('evaluateCaseProcessState guides sequentially through contract, portal, checklist, and protocol', () => {
  const needsContract = evaluateCaseProcessState({
    caseItem: makeCase({ etapaPipeline: 2 }),
    client: makeClient({ portalLiberado: false }),
    docs: [],
    tasks: [],
    deadlines: [],
    generatedDocuments: [],
  });
  assert.equal(needsContract.nextAction.kind, 'generate_contract');
  assert.equal(needsContract.hasSignedContract, false);

  const signedContract: GeneratedDocument = {
    id: 'gd1',
    clientId: 'cli_1',
    caseId: 'case_1',
    tipo: 'contrato',
    status: 'Assinado',
    assinadoEm: '2026-12-01T10:00:00Z',
  } as unknown as GeneratedDocument;

  const needsPortal = evaluateCaseProcessState({
    caseItem: makeCase({ etapaPipeline: 3, portalLiberado: false }),
    client: makeClient({ portalLiberado: false }),
    docs: [],
    tasks: [],
    deadlines: [],
    generatedDocuments: [signedContract],
  });
  assert.equal(needsPortal.nextAction.kind, 'release_portal');

  const needsChecklist = evaluateCaseProcessState({
    caseItem: makeCase({ etapaPipeline: 3 }),
    client: makeClient({ portalLiberado: true }),
    docs: [],
    tasks: [],
    deadlines: [],
    generatedDocuments: [signedContract],
  });
  assert.equal(needsChecklist.nextAction.kind, 'generate_checklist');

  const approvedDoc: CaseDocument = {
    id: 'doc1',
    caseId: 'case_1',
    nomeDocumento: 'Passaporte',
    pessoa: 'Titular',
    obrigatorio: true,
    exigeApostila: false,
    apostilado: false,
    status: 'Aprovado',
    ordemEmissao: 1,
  } as unknown as CaseDocument;

  const readyToAdvance = evaluateCaseProcessState({
    caseItem: makeCase({ etapaPipeline: 6 }),
    client: makeClient({ portalLiberado: true }),
    docs: [approvedDoc],
    tasks: [] as Task[],
    deadlines: [],
    generatedDocuments: [signedContract],
    assessments: [{ id: 'va1', caseId: 'case_1' } as unknown as ViabilityAssessment],
    communicationLogs: [] as CommunicationLog[],
    bloqueioProtocoloMinimo: 100,
  });
  assert.equal(readyToAdvance.nextAction.kind, 'advance_stage');
  assert.equal(readyToAdvance.nextAction.targetStageNumber, 7);
  assert.equal(readyToAdvance.canQuickAdvance, true);
  assert.equal(readyToAdvance.macroSubStages.length, 4);
  assert.equal(readyToAdvance.macroSubStages[3].state, 'current');
});

test('evaluateCaseProcessState blocks quick advance into stage 7 when apostilles or docs are missing', () => {
  const pendingApostilleDoc: CaseDocument = {
    id: 'doc1',
    caseId: 'case_1',
    nomeDocumento: 'Certidão de Antecedentes PF',
    pessoa: 'Titular',
    obrigatorio: true,
    exigeApostila: true,
    apostilado: false,
    status: 'Aprovado',
    ordemEmissao: 1,
  } as unknown as CaseDocument;

  const blocked = evaluateCaseProcessState({
    caseItem: makeCase({ etapaPipeline: 6, dataContrato: '2026-12-01' }),
    client: makeClient({ portalLiberado: true }),
    docs: [pendingApostilleDoc],
    tasks: [],
    deadlines: [],
    bloqueioProtocoloMinimo: 100,
  });
  assert.equal(blocked.canQuickAdvance, false);
  assert.ok(blocked.protocolBlockedReasons.some((r) => r.includes('apostila')));
});

test('buildCaseWhatsAppSummary generates readable PT-BR client status message', () => {
  const caseItem = makeCase({
    etapaPipeline: 8,
    statusSermig: 'Em trâmite',
    numeroPedidoSermig: 'SOL-2026-88421',
    dataProtocolo: '2026-12-01',
    dataContrato: '2026-11-20',
  });
  const playbook = evaluateCaseProcessState({
    caseItem,
    client: makeClient(),
    docs: [],
    tasks: [],
    deadlines: [],
  });
  const text = buildCaseWhatsAppSummary({
    caseItem,
    clientName: 'Marina Silva',
    brandName: 'D&M Integra Chile',
    playbook,
  });
  assert.match(text, /Olá, Marina!/);
  assert.match(text, /SOL-2026-88421/);
  assert.match(text, /4\. Trâmite/);
  assert.match(text, /D&M Integra Chile/);
});
