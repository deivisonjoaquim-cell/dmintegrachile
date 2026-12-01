import assert from 'node:assert/strict';
import test from 'node:test';
import type { Case, CaseDocument, Client, CommunicationLog } from '../types/domain.ts';
import {
  buildScheduledReminderQueue,
  computeNextReminderRunIso,
  DEFAULT_EMAIL_REMINDER_POLICY,
  normalizeEmailReminderPolicy,
  renderEmailTemplatePreview,
  validateEmailReminderPolicy,
} from './emailReminderSchedule.ts';

const BASE_CLIENT: Client = {
  id: 'cli_1',
  nomeCompleto: 'Mariana Costa',
  email: 'mariana@example.com',
  whatsapp: '+5511999990000',
  cpf: '12345678901',
  portalLiberado: true,
  statusAcessoPortal: 'Liberado',
  createdAt: '2026-10-01T10:00:00.000Z',
  passaporte: {
    numero: 'BR998877',
    validade: '2026-12-20',
  },
};

const BASE_CASE: Case = {
  id: 'case_1',
  titulo: 'Residência Temporal Mercosul — Mariana',
  clientId: 'cli_1',
  tipoServico: 'Residência Temporal',
  etapaPipeline: 2,
  statusSermig: 'Não protocolado',
  portalLiberado: true,
  relatorioViabilidadeLiberado: true,
  prioridade: 'Alta',
  dataVencimentoResidencia: '2026-12-12',
  createdAt: '2026-10-01T10:00:00.000Z',
};

const BASE_DOCS: CaseDocument[] = [
  {
    id: 'doc_ant',
    caseId: 'case_1',
    clientId: 'cli_1',
    pessoa: 'Titular',
    nomeDocumento: 'Antecedentes Criminais Polícia Federal',
    categoriaDoc: 'Antecedentes',
    etapaEsteira: '6 Aprovado para Protocolo',
    ordemEmissao: 1,
    status: 'Aprovado',
    validadeDias: 60,
    dataEmissao: '2026-10-15',
    dataValidadeCalculada: '2026-12-06',
    orgaoEmissor: 'PF',
    apostilado: true,
    traduzido: false,
    exigeApostila: true,
    exigeTraducao: false,
    obrigatorio: true,
    peso: 5,
    versao: 1,
  },
  {
    id: 'doc_pass',
    caseId: 'case_1',
    clientId: 'cli_1',
    pessoa: 'Titular',
    nomeDocumento: 'Passaporte Brasileiro',
    categoriaDoc: 'Identidade',
    etapaEsteira: '6 Aprovado para Protocolo',
    ordemEmissao: 1,
    status: 'Aprovado',
    validadeDias: 0,
    dataValidadeCalculada: '2026-12-20',
    orgaoEmissor: 'PF',
    apostilado: false,
    traduzido: false,
    exigeApostila: false,
    exigeTraducao: false,
    obrigatorio: true,
    peso: 5,
    versao: 1,
  },
];

test('normalizeEmailReminderPolicy sanitiza e ordena janelas e limites', () => {
  const normalized = normalizeEmailReminderPolicy({
    alertThresholdsDays: [7, 45, 7, 999, -2, 15],
    cooldownDays: 99,
    scheduleTime: 'invalid',
    copyCustomEmail: 'diretor@empresa.com',
  });
  assert.deepEqual(normalized.alertThresholdsDays, [45, 15, 7]);
  assert.equal(normalized.cooldownDays, 60);
  assert.equal(normalized.scheduleTime, '09:00');
  assert.equal(normalized.copyCustomEmail, 'diretor@empresa.com');
});

test('validateEmailReminderPolicy detecta erros de configuração', () => {
  const bad = {
    ...DEFAULT_EMAIL_REMINDER_POLICY,
    alertThresholdsDays: [],
    cooldownDays: 0,
    scheduleTime: '25:99',
    includeCaseDocuments: false,
    includePassports: false,
    includeVisaAndResidence: false,
    copyCustomEmail: 'email-invalido',
    subjectTemplate: 'Oi',
    introTemplate: 'Curto',
  };
  const errors = validateEmailReminderPolicy(bad);
  assert.equal(errors.length, 7);
});

test('computeNextReminderRunIso calcula corretamente próximo disparo diário, dias úteis e 12h', () => {
  // Terça-feira 2026-12-01 às 10:00 UTC (07:00 BRT) -> 09:00 BRT no mesmo dia = 12:00 UTC
  const nowMorning = new Date('2026-12-01T10:00:00.000Z');
  const nextSameDay = computeNextReminderRunIso(
    { scheduleTime: '09:00', timezone: 'America/Sao_Paulo', frequency: 'daily' },
    nowMorning,
  );
  assert.equal(nextSameDay, '2026-12-01T12:00:00.000Z');

  // Sexta-feira 2026-12-04 às 15:00 UTC (12:00 BRT) -> próximo dia útil (Segunda 2026-12-07 09:00 BRT = 12:00 UTC)
  const fridayAfternoon = new Date('2026-12-04T15:00:00.000Z');
  const nextWeekday = computeNextReminderRunIso(
    { scheduleTime: '09:00', timezone: 'America/Sao_Paulo', frequency: 'weekdays' },
    fridayAfternoon,
  );
  assert.equal(nextWeekday, '2026-12-07T12:00:00.000Z');

  // A cada 12h: 13:00 UTC (10:00 BRT) -> próximo slot é 21:00 BRT = 2026-12-02T00:00:00.000Z
  const afterFirst12h = new Date('2026-12-01T13:00:00.000Z');
  const next12h = computeNextReminderRunIso(
    { scheduleTime: '09:00', timezone: 'America/Sao_Paulo', frequency: 'every_12h' },
    afterFirst12h,
  );
  assert.equal(next12h, '2026-12-02T00:00:00.000Z');
});

test('buildScheduledReminderQueue classifica prontos, cooldown, escopo e sem e-mail', () => {
  const now = new Date('2026-12-01T10:00:00.000Z');
  const logs: CommunicationLog[] = [
    {
      id: 'comm_1',
      clientId: 'cli_1',
      caseId: 'case_1',
      canal: 'E-mail',
      assunto: 'Lembrete de Vencimento: Antecedentes Criminais Polícia Federal',
      mensagem: 'Enviado',
      autorNome: 'Automação SMTP',
      documentId: 'doc_ant',
      createdAt: '2026-11-30T14:00:00.000Z', // 20h atrás -> dentro do cooldown de 2d (crítico)
    },
  ];

  const queue = buildScheduledReminderQueue({
    policy: {
      ...DEFAULT_EMAIL_REMINDER_POLICY,
      alertThresholdsDays: [30, 15, 7],
      includeCaseDocuments: true,
      includePassports: false, // exclui passaporte
      includeVisaAndResidence: true,
    },
    docs: BASE_DOCS,
    cases: [BASE_CASE],
    clients: [BASE_CLIENT],
    communicationLogs: logs,
    now,
  });

  // Passaporte excluído -> sobram Antecedentes (cooldown) e Visto/Residência (agendado)
  assert.equal(queue.items.length, 2);
  assert.equal(queue.inCooldown.length, 1);
  assert.equal(queue.inCooldown[0].item.doc.id, 'doc_ant');
  assert.equal(queue.readyToSend.length, 1);
  assert.equal(queue.readyToSend[0].item.itemKind, 'visto');
  assert.equal(queue.readyToSend[0].matchedThresholdDays, 15);
});

test('renderEmailTemplatePreview substitui variáveis e sanitiza quebras de linha no assunto', () => {
  const rendered = renderEmailTemplatePreview({
    subjectTemplate: 'Aviso {{dias}}d\n{{documento}} — {{empresa}}',
    introTemplate: 'Olá {{cliente}}, seu {{documento}} no processo {{processo}} vence em {{validade}}.',
    clientName: 'Carlos Silva',
    documentName: 'Certidão de Antecedentes',
    daysRemaining: 12,
    expirationDateBR: '13/12/2026',
    caseTitle: 'Residência Mercosul',
    brandName: 'D&M Integra Chile',
  });

  assert.equal(rendered.subject, 'Aviso 12d Certidão de Antecedentes — D&M Integra Chile');
  assert.ok(rendered.intro.includes('Carlos Silva'));
  assert.ok(rendered.intro.includes('13/12/2026'));
});
