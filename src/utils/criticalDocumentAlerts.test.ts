import test from 'node:test';
import assert from 'node:assert/strict';
import type { CaseDocument, Client, UserIdentityDocument } from '../types/domain';
import {
  buildCriticalAlertAutoNotification,
  buildCriticalDocumentAlerts,
} from './criticalDocumentAlerts';

const REFERENCE_DATE = new Date('2026-06-15T12:00:00Z');

const BASE_CLIENT: Client = {
  id: 'cli_01',
  nomeCompleto: 'Mariana Souza',
  cpf: '123.456.789-00',
  email: 'mariana@example.com',
  whatsapp: '+55 11 99999-0000',
  portalLiberado: true,
  statusAcessoPortal: 'Liberado',
  passaporte: {
    numero: 'BR998877',
    validade: '2026-06-25',
  },
  createdAt: '2026-03-01T10:00:00Z',
};

function makeCaseDoc(overrides: Partial<CaseDocument>): CaseDocument {
  return {
    id: 'doc_1',
    caseId: 'case_1',
    clientId: 'cli_01',
    pessoa: 'Titular',
    nomeDocumento: 'Certidão de Antecedentes Polícia Federal',
    categoriaDoc: 'Antecedentes',
    etapaEsteira: '6 Aprovado para Protocolo',
    ordemEmissao: 1,
    status: 'Aprovado',
    validadeDias: 60,
    apostilado: true,
    traduzido: false,
    exigeApostila: true,
    exigeTraducao: false,
    obrigatorio: true,
    peso: 5,
    versao: 1,
    ...overrides,
  };
}

test('classifies expired, critical (<=15d), warning (16-30d) and ignores safe documents (>30d)', () => {
  const docs: CaseDocument[] = [
    makeCaseDoc({
      id: 'doc_safe',
      nomeDocumento: 'Diploma Universitário Apostilado',
      dataValidadeCalculada: '2026-09-20', // 97d -> ignored
    }),
    makeCaseDoc({
      id: 'doc_warning',
      nomeDocumento: 'Comprovante de Renda Atualizado',
      dataValidadeCalculada: '2026-07-08', // 23d -> warning
    }),
    makeCaseDoc({
      id: 'doc_critical',
      nomeDocumento: 'Antecedentes Polícia Federal',
      dataEmissao: '2026-04-24', // +60d = 2026-06-23 -> 8d -> critical
      validadeDias: 60,
    }),
    makeCaseDoc({
      id: 'doc_expired',
      nomeDocumento: 'Certidão de Nascimento Apostilada',
      dataValidadeCalculada: '2026-06-10', // -5d -> expired
    }),
  ];

  const snapshot = buildCriticalDocumentAlerts({
    docs,
    client: { ...BASE_CLIENT, passaporte: { numero: 'BR998877', validade: '2030-01-01' } },
    referenceDate: REFERENCE_DATE,
  });

  assert.equal(snapshot.hasAlerts, true);
  assert.equal(snapshot.highestSeverity, 'expired');
  assert.deepEqual(snapshot.counts, {
    total: 3,
    expired: 1,
    critical: 1,
    warning: 1,
  });
  assert.deepEqual(
    snapshot.items.map((item) => [item.docId, item.severity]),
    [
      ['doc_expired', 'expired'],
      ['doc_critical', 'critical'],
      ['doc_warning', 'warning'],
    ],
  );
  assert.match(snapshot.items[0].countdownLabel, /Vencido há 5 dias/);
  assert.match(snapshot.items[1].countdownLabel, /Expira em 8 dias/);
  assert.match(snapshot.items[1].guidance, /60 dias/);
});

test('includes expiring scanned identity documents and profile passport when not already in caseDocuments', () => {
  const identityDocs: UserIdentityDocument[] = [
    {
      id: 'iddoc_rg',
      ownerUid: 'uid_1',
      docType: 'cnh',
      title: 'CNH Digitalizada',
      expirationDate: '2026-06-20', // 5d -> critical
      fileName: 'cnh.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 12000,
      imageDataUrl: 'data:image/jpeg;base64,abc',
      storageBackend: 'firestore_profile',
      captureMethod: 'camera',
      createdAt: '2026-05-01T10:00:00Z',
      updatedAt: '2026-05-01T10:00:00Z',
    },
  ];

  const snapshot = buildCriticalDocumentAlerts({
    docs: [],
    identityDocs,
    client: BASE_CLIENT, // passport expires 2026-06-25 -> 10d -> critical
    referenceDate: REFERENCE_DATE,
  });

  assert.equal(snapshot.counts.total, 2);
  assert.equal(snapshot.counts.critical, 2);
  assert.equal(snapshot.items[0].source, 'identity_document');
  assert.equal(snapshot.items[0].daysRemaining, 5);
  assert.equal(snapshot.items[1].source, 'client_passport');
  assert.equal(snapshot.items[1].daysRemaining, 10);
});

test('builds deterministic automatic notification payload and changes fingerprint when expiration updates', () => {
  const docA = makeCaseDoc({
    id: 'doc_pf',
    nomeDocumento: 'Antecedentes PF',
    dataValidadeCalculada: '2026-06-22', // 7d -> critical
  });

  const snap1 = buildCriticalDocumentAlerts({
    docs: [docA],
    referenceDate: REFERENCE_DATE,
  });
  const notif1 = buildCriticalAlertAutoNotification(snap1);
  assert.ok(notif1);
  assert.equal(notif1.severity, 'critical');
  assert.match(notif1.title, /Antecedentes PF/);

  const snap2 = buildCriticalDocumentAlerts({
    docs: [{ ...docA, dataValidadeCalculada: '2026-06-14' }], // expired
    referenceDate: REFERENCE_DATE,
  });
  const notif2 = buildCriticalAlertAutoNotification(snap2);
  assert.ok(notif2);
  assert.equal(notif2.severity, 'expired');
  assert.notEqual(notif1.key, notif2.key);
});

test('returns empty snapshot and null auto-notification when all documents are valid beyond threshold', () => {
  const snap = buildCriticalDocumentAlerts({
    docs: [
      makeCaseDoc({
        id: 'doc_ok',
        dataValidadeCalculada: '2026-10-10',
      }),
    ],
    referenceDate: REFERENCE_DATE,
  });

  assert.equal(snap.hasAlerts, false);
  assert.equal(snap.highestSeverity, null);
  assert.equal(buildCriticalAlertAutoNotification(snap), null);
});
