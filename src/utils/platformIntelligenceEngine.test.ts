import assert from 'node:assert/strict';
import test from 'node:test';
import type { Case, CaseDocument, Client, Lead, Partner, PartnerProposal } from '../types/domain';
import {
  buildStaffSmartActions,
  computeClientSmartForecast,
  countPendingPartnerProposals,
  evaluatePartnerQualification,
  getFocusOptionsForPersona,
  matchPartnersForClientNeed,
  resolveVisitorJourneyRecommendation,
} from './platformIntelligenceEngine.ts';

test('visitor concierge returns localized focus options and actionable recommendations', () => {
  const ptOptions = getFocusOptionsForPersona('mudar_chile', 'pt-BR');
  assert.ok(ptOptions.length >= 3);

  const recCosts = resolveVisitorJourneyRecommendation('mudar_chile', 'calcular_custos', 'pt-BR');
  assert.equal(recCosts.primaryAction.path, '/ferramentas');
  assert.ok(recCosts.whatsappText.length > 10);

  const recPartner = resolveVisitorJourneyRecommendation('empresa_parceira', 'ser_parceiro', 'es-CL');
  assert.equal(recPartner.primaryAction.path, '/seja-parceiro');
  assert.match(recPartner.title, /Postula tu empresa/i);

  const recClient = resolveVisitorJourneyRecommendation('ja_cliente', 'acompanhar_processo', 'pt-BR');
  assert.equal(recClient.primaryAction.path, '/acompanhar');
});

test('computeClientSmartForecast estimates readiness days, stage partner macro, and family summary', () => {
  const early = computeClientSmartForecast({
    clientName: 'Ana Paula',
    visaLabel: 'MERCOSUL',
    pipelineStage: 3,
    pipelineTotal: 15,
    statusSermig: 'Não protocolado',
    approvedDocsCount: 2,
    mandatoryDocsCount: 5,
    reprovedDocsCount: 1,
    unsignedDocsCount: 1,
    nextMilestoneLabel: 'Revisão documental',
  });
  assert.equal(early.estimatedDaysToProtocol, 3 * 3 + 2 + 1);
  assert.equal(early.recommendedPartnerMacro, 'Documental');
  assert.match(early.shareableFamilySummary, /Ana Paula/);
  assert.match(early.shareableFamilySummary, /MERCOSUL/);

  const midStage = computeClientSmartForecast({
    clientName: 'Carlos',
    visaLabel: 'RENTISTA',
    pipelineStage: 8,
    pipelineTotal: 15,
    statusSermig: 'Não protocolado',
    approvedDocsCount: 5,
    mandatoryDocsCount: 5,
    reprovedDocsCount: 0,
    unsignedDocsCount: 0,
    nextMilestoneLabel: 'Protocolo SERMIG',
  });
  assert.equal(midStage.estimatedDaysToProtocol, 0);
  assert.equal(midStage.recommendedPartnerMacro, 'Imobiliario');

  const lateStage = computeClientSmartForecast({
    clientName: 'Beatriz',
    visaLabel: 'MERCOSUL',
    pipelineStage: 12,
    pipelineTotal: 15,
    statusSermig: 'Em trâmite',
    approvedDocsCount: 5,
    mandatoryDocsCount: 5,
    reprovedDocsCount: 0,
    unsignedDocsCount: 0,
    nextMilestoneLabel: 'Estampado Eletrônico',
  });
  assert.equal(lateStage.recommendedPartnerMacro, 'RH');
  assert.match(lateStage.readinessLabel, /protocolado/i);
});

test('evaluatePartnerQualification classifies readiness tiers accurately', () => {
  const top = evaluatePartnerQualification({
    atendePortugues: true,
    possuiRegistroAtivo: true,
    retornoAte24h: true,
    atendimentoChileOuRemoto: true,
  });
  assert.equal(top.tier, 'prioritario');
  assert.equal(top.score, 4);
  assert.match(top.summaryTag, /4\/4/);

  const mid = evaluatePartnerQualification({
    atendePortugues: true,
    possuiRegistroAtivo: true,
    retornoAte24h: false,
    atendimentoChileOuRemoto: false,
  });
  assert.equal(mid.tier, 'aderente');
  assert.equal(mid.score, 2);

  const low = evaluatePartnerQualification({
    atendePortugues: false,
    possuiRegistroAtivo: false,
    retornoAte24h: false,
    atendimentoChileOuRemoto: true,
  });
  assert.equal(low.tier, 'em_estruturacao');
  assert.equal(low.score, 1);
});

test('buildStaffSmartActions prioritizes hot leads, ready-to-file cases, stalled cases, proposals, and signatures', () => {
  const now = new Date('2026-12-03T12:00:00.000Z');
  const leads: Lead[] = [
    {
      id: 'lead-1',
      nome: 'Mariana Souza',
      email: 'mariana@example.com',
      whatsapp: '+5511999990001',
      origem: 'diagnostico',
      statusFunil: 'Novo',
      temperatura: 'Quente',
      prioridade: 'Alta',
      createdAt: '2026-12-03T06:00:00.000Z',
    } as unknown as Lead,
  ];
  const clients: Client[] = [
    { id: 'cli-1', nomeCompleto: 'João Ready', whatsapp: '+5511999990002' } as unknown as Client,
    { id: 'cli-2', nomeCompleto: 'Pedro Stalled', whatsapp: '+5511999990003' } as unknown as Client,
  ];
  const cases: Case[] = [
    {
      id: 'case-1',
      clientId: 'cli-1',
      titulo: 'DM-2026-001',
      etapaPipeline: 7,
      statusSermig: 'Não protocolado',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-02T10:00:00.000Z',
    } as unknown as Case,
    {
      id: 'case-2',
      clientId: 'cli-2',
      titulo: 'DM-2026-002',
      etapaPipeline: 5,
      statusSermig: 'Em trâmite',
      createdAt: '2026-11-01T10:00:00.000Z',
      updatedAt: '2026-11-10T10:00:00.000Z',
    } as unknown as Case,
  ];
  const docs: CaseDocument[] = [
    {
      id: 'doc-1',
      caseId: 'case-1',
      nomeDocumento: 'Passaporte',
      obrigatorio: true,
      status: 'Aprovado',
    } as unknown as CaseDocument,
  ];

  const actions = buildStaffSmartActions({
    leads,
    clients,
    cases,
    docs,
    pendingProposalsCount: 2,
    pendingSignaturesCount: 1,
    now,
  });

  assert.equal(actions.length, 5);
  assert.equal(actions[0].category, 'lead');
  assert.equal(actions[1].category, 'protocolo');
  assert.equal(actions[2].category, 'parado');
  assert.equal(actions[3].category, 'parceiro');
  assert.equal(actions[4].category, 'assinatura');
});

test('matchPartnersForClientNeed ranks matching active partners and generates ready referral message', () => {
  const partners: Partner[] = [
    {
      id: 'p1',
      nome: 'Santiago Living',
      categoria: 'Imobiliária',
      pais: 'Chile',
      cidadeRegiao: 'Santiago - Las Condes',
      whatsapp: '+56912345678',
      recomendadoAosClientes: true,
      statusHomologacao: 'Ativo/Indicado',
      avaliacao: 4.9,
      descricaoPublica: 'Locação para brasileiros.',
    } as unknown as Partner,
    {
      id: 'p2',
      nome: 'Valpo Homes',
      categoria: 'Imobiliária',
      pais: 'Chile',
      cidadeRegiao: 'Viña del Mar',
      whatsapp: '+56987654321',
      recomendadoAosClientes: true,
      statusHomologacao: 'Ativo/Indicado',
      avaliacao: 4.7,
      descricaoPublica: 'Imóveis na costa.',
    } as unknown as Partner,
    {
      id: 'p3',
      nome: 'Inativo Corp',
      categoria: 'Imobiliária',
      pais: 'Chile',
      cidadeRegiao: 'Santiago',
      recomendadoAosClientes: false,
      statusHomologacao: 'Não Indicado/Suspenso',
      avaliacao: 5,
    } as unknown as Partner,
  ];

  const matches = matchPartnersForClientNeed({
    partners,
    clientName: 'Fernanda Costa',
    needMacroOrCategory: 'Imobiliario',
    targetCity: 'Santiago',
    preferredCountry: 'Chile',
  });

  assert.equal(matches.length, 2);
  assert.equal(matches[0].partner.id, 'p1');
  assert.match(matches[0].referralMessage, /Fernanda/);
  assert.match(matches[0].referralMessage, /Santiago Living/);
});

test('countPendingPartnerProposals counts only Pendente and Em Análise statuses', () => {
  const proposals: PartnerProposal[] = [
    { id: '1', status: 'Pendente' } as unknown as PartnerProposal,
    { id: '2', status: 'Em Análise' } as unknown as PartnerProposal,
    { id: '3', status: 'Aprovado' } as unknown as PartnerProposal,
    { id: '4', status: 'Arquivado' } as unknown as PartnerProposal,
  ];
  assert.equal(countPendingPartnerProposals(proposals), 2);
});
