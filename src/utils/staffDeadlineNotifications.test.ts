import test from 'node:test';
import assert from 'node:assert/strict';
import type { Case, CaseDocument, Client, Deadline, Dependent, Lead, LegalSource, Task } from '../types/domain';
import {
  collectStaffDeadlineNotifications,
  DEFAULT_STAFF_NOTIF_PREFS,
  getUnreadStaffNotifications,
  isStaffNotificationRead,
  isStaffNotificationSnoozed,
} from './staffDeadlineNotifications';

const REF_DATE = new Date('2026-12-12T12:00:00Z');

function makeClient(overrides: Partial<Client> = {}): Client {
  return {
    id: 'cli_1',
    nomeCompleto: 'Ana Paula Souza',
    cpf: '12345678900',
    email: 'ana@example.com',
    whatsapp: '+5511999990000',
    portalLiberado: true,
    statusAcessoPortal: 'Liberado',
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function makeCase(overrides: Partial<Case> = {}): Case {
  return {
    id: 'case_1',
    titulo: 'Ana Paula – Mercosul 15',
    clientId: 'cli_1',
    tipoServico: 'Residência Temporal',
    etapaPipeline: 9,
    statusSermig: 'Aprovado',
    portalLiberado: true,
    relatorioViabilidadeLiberado: true,
    prioridade: 'Alta',
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

test('detects D.S. 296/2022 90-day visa renewal window, <10d critical cliff, and expired visas', () => {
  const clients = [
    makeClient({ id: 'cli_1', nomeCompleto: 'Cliente 65d' }),
    makeClient({ id: 'cli_2', nomeCompleto: 'Cliente 7d' }),
    makeClient({ id: 'cli_3', nomeCompleto: 'Cliente Vencido' }),
  ];
  const cases = [
    // 65 days ahead -> open 90-10d renewal window (atencao)
    makeCase({ id: 'c_65', clientId: 'cli_1', dataVencimentoResidencia: '2027-02-15' }),
    // 7 days ahead -> past 10d preventive window (critico)
    makeCase({ id: 'c_7', clientId: 'cli_2', dataVencimentoResidencia: '2026-12-19' }),
    // 5 days expired -> critico
    makeCase({ id: 'c_exp', clientId: 'cli_3', dataVencimentoResidencia: '2026-12-07' }),
  ];

  const summary = collectStaffDeadlineNotifications({
    cases,
    clients,
    renewalWindowDays: 90,
    now: REF_DATE,
  });

  assert.equal(summary.counts.renovacoes, 3);
  assert.equal(summary.counts.criticos, 2);
  assert.equal(summary.counts.atencao, 1);

  const expired = summary.items.find((i) => i.caseId === 'c_exp');
  const cliff = summary.items.find((i) => i.caseId === 'c_7');
  const windowOpen = summary.items.find((i) => i.caseId === 'c_65');
  assert.equal(expired?.severity, 'critico');
  assert.equal(cliff?.severity, 'critico');
  assert.match(cliff?.titulo || '', /<10d/);
  assert.equal(windowOpen?.severity, 'atencao');
  assert.match(windowOpen?.legalBasis || '', /296\/2022/);

  // Narrowing renewalWindowDays to 30 excludes the 65-day renewal
  const summary30 = collectStaffDeadlineNotifications({
    cases,
    clients,
    renewalWindowDays: 30,
    now: REF_DATE,
  });
  assert.equal(summary30.counts.renovacoes, 2);
});

test('detects Art. 43 30-day Cédula/RUT deadline, 90d Estampado, SERMIG Requerimento, and 180d Ley 19.880', () => {
  const client = makeClient();
  const cases = [
    // Entered Chile 24 days ago -> 6 days left for Art. 43 Cédula/RUT (critico)
    makeCase({ id: 'c_ced', dataEntradaChile: '2026-11-18', etapaPipeline: 12 }),
    // Estampado limit in 10 days (no entry yet) -> critico
    makeCase({ id: 'c_est', dataLimiteEntrada: '2026-12-22' }),
    // SERMIG Requerimento in 4 days -> critico
    makeCase({ id: 'c_req', prazoRequerimento: '2026-12-16', statusSermig: 'Requerimento de documentos' }),
    // Protocol 190 days ago still Em trâmite -> urgente (Art. 27 Ley 19.880)
    makeCase({ id: 'c_180', dataProtocolo: '2026-06-05', statusSermig: 'Em trâmite' }),
  ];

  const summary = collectStaffDeadlineNotifications({
    cases,
    clients: [client],
    now: REF_DATE,
  });

  const ced = summary.items.find((i) => i.id === 'cedula_30d_c_ced');
  const est = summary.items.find((i) => i.id === 'estampado_entry_c_est');
  const req = summary.items.find((i) => i.id === 'sermig_req_c_req');
  const ley180 = summary.items.find((i) => i.id === 'sermig_180d_c_180');

  assert.equal(ced?.severity, 'critico');
  assert.equal(ced?.daysRemaining, 6);
  assert.match(ced?.legalBasis || '', /Art\. 43/);
  assert.equal(est?.severity, 'critico');
  assert.equal(req?.severity, 'critico');
  assert.equal(ley180?.severity, 'urgente');
  assert.match(ley180?.legalBasis || '', /19\.880/);
});

test('monitors short-validity documents, passports (<6m), deadlines, tasks, tourist leads >90d, and legal source reviews', () => {
  const client = makeClient({
    passaporte: { numero: 'BR123', validade: '2027-01-05' }, // 24 days -> critico
  });
  const dep: Dependent = {
    id: 'dep_1',
    clientId: client.id,
    nomeCompleto: 'Pedro Filho',
    parentesco: 'Filho(a)',
    passaporteValidade: '2027-04-10', // ~119 days -> atencao
  };
  const c = makeCase();
  const docs: CaseDocument[] = [
    {
      id: 'doc_pf',
      caseId: c.id,
      clientId: client.id,
      pessoa: 'Titular',
      nomeDocumento: 'Antecedentes Criminais PF',
      categoriaDoc: 'Antecedentes',
      etapaEsteira: '5 Pronto para Apostila/Tradução',
      ordemEmissao: 1,
      status: 'Aprovado',
      validadeDias: 60,
      dataEmissao: '2026-10-20', // expires 2026-12-19 (7d -> critico)
      apostilado: true,
      traduzido: false,
      exigeApostila: true,
      exigeTraducao: false,
      obrigatorio: true,
      peso: 5,
      versao: 1,
    },
  ];
  const deadlines: Deadline[] = [
    {
      id: 'dl_1',
      caseId: c.id,
      clientId: client.id,
      titulo: 'Pagar taxa SERMIG',
      tipo: 'Resposta Requerimento/Recurso',
      dataLimite: '2026-12-14', // 2 days -> critico
      concluido: false,
    },
  ];
  const tasks: Task[] = [
    {
      id: 't_1',
      caseId: c.id,
      clientId: client.id,
      titulo: 'Conferir tradução juramentada',
      status: 'Pendente',
      prioridade: 'Alta',
      prazo: '2026-12-11', // overdue -> critico
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];
  const leads: Lead[] = [
    {
      id: 'lead_tur',
      nome: 'Marcos Turista',
      whatsapp: '11988887777',
      email: 'marcos@example.com',
      cidadeUf: 'Santiago',
      origem: 'Site',
      interesse: 'Mercosul',
      statusFunil: 'Novo',
      prioridade: 'Urgente',
      lgpdAceito: true,
      lgpdVersao: '1.0',
      lgpdData: '2026-12-12T00:00:00Z',
      createdAt: '2026-12-12T00:00:00Z',
      respostasTriagem: {
        nome: 'Marcos Turista',
        whatsapp: '11988887777',
        email: 'marcos@example.com',
        cidadeUf: 'Santiago',
        origem: 'Site',
        localizacao: 'No Chile como turista',
        diasTuristaNoChile: 'entre_91_180',
        jaProrrogouTurismo: false,
        nacionalidadeBrasileira: true,
        possuiSegundaNacionalidade: false,
        passaporteValidadeMeses: 24,
        vinculoFamiliarChile: false,
        vinculoFormalizado: false,
        objetivo: 'explorar',
        possuiOfertaTrabalhoFormal: false,
        possuiMatriculaReconhecida: false,
        possuiRendaPassiva: false,
        possuiCapitalComprovadoOrigem: false,
        titularTemResidenciaChile: false,
        overstay: false,
        ordenAbandono: false,
        rejeicaoAnterior: false,
        antecedentesCriminais: false,
        familiaAcompanhante: false,
        quantidadeDependentes: 0,
        prazoPretendido: 'Imediato (até 30 dias)',
        documentosJaPossui: [],
        lgpdAceito: true,
        lgpdVersao: '1.0',
      },
    },
  ];
  const legalSources: LegalSource[] = [
    {
      id: 'leg_old',
      titulo: 'Ley Nº 21.325',
      tipo: 'Lei',
      pais: 'Chile',
      numeroAno: '21.325/2021',
      orgaoEmissor: 'BCN',
      artigos: 'Arts. 43, 50, 74, 79',
      resumoPortugues: 'Lei de Migração',
      explicacaoCliente: 'Marco legal migratório do Chile',
      textoIntegral: '',
      tags: ['migracao'],
      linkOficial: 'https://www.bcn.cl/leychile/navegar?idNorma=1158549',
      versao: '1.0',
      ultimaVerificacao: '2026-08-01',
      statusVigencia: 'Vigente',
    },
  ];

  const summary = collectStaffDeadlineNotifications({
    cases: [c],
    clients: [client],
    dependents: [dep],
    docs,
    deadlines,
    tasks,
    leads,
    legalSources,
    now: REF_DATE,
  });

  assert.ok(summary.items.some((i) => i.id === 'doc_exp_doc_pf' && i.severity === 'critico'));
  assert.ok(summary.items.some((i) => i.id === 'passport_client_cli_1' && i.severity === 'critico'));
  assert.ok(summary.items.some((i) => i.id === 'passport_dep_dep_1' && i.severity === 'atencao'));
  assert.ok(summary.items.some((i) => i.id === 'deadline_dl_1' && i.severity === 'critico'));
  assert.ok(summary.items.some((i) => i.id === 'task_t_1' && i.severity === 'critico'));
  assert.ok(summary.items.some((i) => i.id === 'lead_tourist_lead_tur' && i.severity === 'critico'));
  assert.ok(summary.items.some((i) => i.id === 'legal_rev_leg_old' && i.severity === 'atencao'));
});

test('read & snooze filters work and fingerprint escalation re-surfaces worsened alerts', () => {
  const client = makeClient();
  const c = makeCase({ dataVencimentoResidencia: '2027-01-25' }); // 44 days -> atencao

  const early = collectStaffDeadlineNotifications({ cases: [c], clients: [client], now: REF_DATE });
  assert.equal(early.items.length, 1);
  const earlyAlert = early.items[0];
  assert.equal(earlyAlert.severity, 'atencao');

  const prefs = {
    ...DEFAULT_STAFF_NOTIF_PREFS,
    readFingerprints: [earlyAlert.fingerprint],
  };
  assert.equal(isStaffNotificationRead(earlyAlert, prefs), true);
  assert.equal(getUnreadStaffNotifications(early.items, prefs, REF_DATE.getTime()).length, 0);

  // 38 days later -> only 6 days left -> escalates to critico -> NEW fingerprint -> unread again!
  const later = collectStaffDeadlineNotifications({
    cases: [c],
    clients: [client],
    now: new Date('2027-01-19T12:00:00Z'),
  });
  assert.equal(later.items[0].severity, 'critico');
  assert.equal(isStaffNotificationRead(later.items[0], prefs), false);
  assert.equal(getUnreadStaffNotifications(later.items, prefs).length, 1);

  // Snoozing for 24h hides it from unread until expiry
  const snoozedPrefs = {
    ...prefs,
    snoozedUntilByFingerprint: {
      [later.items[0].fingerprint]: Date.parse('2027-01-20T12:00:00Z'),
    },
  };
  assert.equal(isStaffNotificationSnoozed(later.items[0], snoozedPrefs, Date.parse('2027-01-19T18:00:00Z')), true);
  assert.equal(isStaffNotificationSnoozed(later.items[0], snoozedPrefs, Date.parse('2027-01-20T18:00:00Z')), false);
});
