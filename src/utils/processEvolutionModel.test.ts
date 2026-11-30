import test from 'node:test';
import assert from 'node:assert/strict';
import type { Case, CaseDocument, Deadline, Lead, ViabilityAssessment } from '../types/domain';
import { buildProcessEvolutionModel } from './processEvolutionModel';

const REFERENCE_DATE = new Date('2026-06-15T12:00:00Z');

const BASE_CASE: Case = {
  id: 'case_1',
  titulo: 'Residência Temporal · Acordo Mercosul',
  clientId: 'cli_1',
  tipoServico: 'Residência Temporal',
  etapaPipeline: 7,
  statusSermig: 'Em trâmite',
  portalLiberado: true,
  relatorioViabilidadeLiberado: true,
  dataContrato: '2026-04-10',
  dataProtocolo: '2026-06-05',
  numeroPedidoSermig: 'SERMIG-2026-8842',
  prioridade: 'Alta',
  createdAt: '2026-04-10T10:00:00Z',
};

const BASE_LEAD: Lead = {
  id: 'lead_1',
  nome: 'Mariana Souza',
  whatsapp: '+5511999990000',
  email: 'mariana@example.com',
  cidadeUf: 'São Paulo/SP',
  origem: 'Site',
  interesse: 'Residência Temporal Mercosul',
  subcategoriaSugerida: 'Acordo Mercosul (Brasileiros)',
  statusFunil: 'Fechado',
  prioridade: 'Alta',
  lgpdAceito: true,
  lgpdVersao: '1.0',
  lgpdData: '2026-04-02T09:00:00Z',
  createdAt: '2026-04-02T09:00:00Z',
};

function makeDoc(overrides: Partial<CaseDocument>): CaseDocument {
  return {
    id: 'd1',
    caseId: 'case_1',
    clientId: 'cli_1',
    pessoa: 'Titular',
    nomeDocumento: 'Passaporte Válido',
    categoriaDoc: 'Identidade',
    etapaEsteira: '6 Aprovado para Protocolo',
    ordemEmissao: 1,
    status: 'Aprovado',
    validadeDias: 3650,
    apostilado: false,
    traduzido: false,
    exigeApostila: false,
    exigeTraducao: false,
    obrigatorio: true,
    peso: 5,
    versao: 1,
    ...overrides,
  };
}

test('builds chronological Recharts evolution series anchored to real Firestore dates and next milestone', () => {
  const docs: CaseDocument[] = [
    makeDoc({
      id: 'd1',
      nomeDocumento: 'Passaporte',
      enviadoEm: '2026-04-20T12:00:00Z',
      analisadoEm: '2026-04-22T15:00:00Z',
      status: 'Aprovado',
    }),
    makeDoc({
      id: 'd2',
      nomeDocumento: 'Antecedentes PF',
      enviadoEm: '2026-05-18T12:00:00Z',
      analisadoEm: '2026-05-25T15:00:00Z',
      status: 'Aprovado',
    }),
    makeDoc({
      id: 'd3',
      nomeDocumento: 'Certidão de Nascimento',
      enviadoEm: '2026-06-01T12:00:00Z',
      status: 'Em análise',
      etapaEsteira: '3 Em Conferência',
    }),
  ];

  const assessments: ViabilityAssessment[] = [
    {
      id: 'va_1',
      clientId: 'cli_1',
      caseId: 'case_1',
      versao: 1,
      notaGeral: 88,
      enquadramentoLegal: 'Ley 21.325',
      elegibilidadeRiscos: 'Sem impedimentos relevantes.',
      fundamentacaoNormativa: 'Decreto Supremo 177/2022',
      recomendacoes: 'Manter certidões dentro da janela de 60 dias.',
      rascunhoIa: false,
      liberadoAoCliente: true,
      autorNome: 'Consultor Técnico',
      createdAt: '2026-04-14T11:00:00Z',
    },
  ];

  const deadlines: Deadline[] = [
    {
      id: 'dl_1',
      titulo: 'Acompanhamento de Resolução SERMIG',
      tipo: 'Prazo Legal 6 Meses SERMIG',
      caseId: 'case_1',
      clientId: 'cli_1',
      dataLimite: '2026-07-10',
      concluido: false,
    },
  ];

  const model = buildProcessEvolutionModel({
    activeCase: BASE_CASE,
    docs,
    assessments,
    lead: BASE_LEAD,
    deadlines,
    modality: 'completa',
    currentReadinessPct: 72,
    referenceDate: REFERENCE_DATE,
  });

  // Verify chronological ordering of dates
  for (let i = 1; i < model.points.length; i += 1) {
    assert.ok(
      model.points[i].dateIso >= model.points[i - 1].dateIso,
      `Expected ${model.points[i].dateIso} >= ${model.points[i - 1].dateIso}`,
    );
  }

  // Verify today point matches current pipeline stage (7/15 = 47%) and readiness (72%)
  const todayPoint = model.points.find((p) => p.label === 'Hoje');
  assert.ok(todayPoint);
  assert.equal(todayPoint.progressoProcessoPct, 47);
  assert.equal(todayPoint.prontidaoDocumentalPct, 72);
  assert.equal(todayPoint.documentosAprovados, 2);

  // Verify projected next milestone from open deadline
  const projPoint = model.points.find((p) => p.isProjection);
  assert.ok(projPoint);
  assert.equal(projPoint.dateIso, '2026-07-10');
  assert.equal(model.summary.nextMilestoneLabel, 'Acompanhamento de Resolução SERMIG');
  assert.equal(model.summary.currentStageNumber, 7);
  assert.equal(model.summary.totalStages, 15);
});

test('handles early-stage / empty-history case without breaking chart geometry', () => {
  const model = buildProcessEvolutionModel({
    activeCase: null,
    docs: [],
    modality: 'orientativa',
    currentReadinessPct: 0,
    referenceDate: REFERENCE_DATE,
  });

  // Must always provide at least start + today (+ optional projection) points for Recharts curve
  assert.ok(model.points.length >= 2);
  assert.equal(model.summary.totalStages, 6);
  assert.equal(model.summary.currentStageNumber, 1);
  assert.equal(model.summary.currentProcessPct, 17);
});
