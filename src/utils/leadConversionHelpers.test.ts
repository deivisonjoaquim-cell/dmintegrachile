import test from 'node:test';
import assert from 'node:assert/strict';
import type { Client, Lead, VisaCategory } from '../types/domain';
import {
  buildClientPayloadFromLead,
  extractDependentsFromDiagnosticAnswers,
  findMatchingClientForLead,
  findOrphanedConvertedLeads,
  hasActiveLinkedClient,
  resolveVisaCategoryForLead,
  shouldAutoConvertOnStageChange,
} from './leadConversionHelpers';

function makeLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: 'lead_1',
    nome: 'Maria Silva',
    whatsapp: '(11) 98888-7777',
    email: 'maria@example.com',
    cidadeUf: 'São Paulo/SP',
    origem: 'Site',
    interesse: 'Residência Temporal Mercosul',
    statusFunil: 'Orçamento Enviado',
    prioridade: 'Alta',
    lgpdAceito: true,
    lgpdVersao: '1.0',
    lgpdData: '2026-10-01T10:00:00.000Z',
    createdAt: '2026-10-01T10:00:00.000Z',
    ...overrides,
  };
}

function makeClient(overrides: Partial<Client> = {}): Client {
  return {
    id: 'cli_1',
    nomeCompleto: 'Maria Silva',
    cpf: '',
    email: 'maria@example.com',
    whatsapp: '11988887777',
    portalLiberado: false,
    statusAcessoPortal: 'Pendente liberação',
    createdAt: '2026-10-02T10:00:00.000Z',
    ...overrides,
  };
}

test('detecta leads marcados como Fechado sem cliente ativo correspondente', () => {
  const leadOk = makeLead({ id: 'lead_ok', statusFunil: 'Fechado', convertedClientId: 'cli_1' });
  const leadOrfao = makeLead({
    id: 'lead_orfao',
    nome: 'Carlos Pereira',
    email: 'carlos@example.com',
    whatsapp: '(21) 97777-1111',
    statusFunil: 'Fechado',
  });
  const leadClienteArquivado = makeLead({
    id: 'lead_arq',
    nome: 'Ana Souza',
    email: 'ana@example.com',
    whatsapp: '(31) 96666-2222',
    statusFunil: 'Fechado',
    convertedClientId: 'cli_arq',
  });

  const clients: Client[] = [
    makeClient({ id: 'cli_1', email: 'maria@example.com' }),
    makeClient({ id: 'cli_arq', nomeCompleto: 'Ana Souza', email: 'ana@example.com', arquivado: true }),
  ];

  const orphans = findOrphanedConvertedLeads([leadOk, leadOrfao, leadClienteArquivado], clients);
  assert.deepEqual(
    orphans.map((l) => l.id),
    ['lead_orfao', 'lead_arq'],
  );
  assert.equal(hasActiveLinkedClient(leadOk, clients), true);
  assert.equal(hasActiveLinkedClient(leadOrfao, clients), false);
});

test('aciona conversão automática ao mover lead para Fechado apenas para admin/consultor sem cliente ativo', () => {
  const lead = makeLead({ id: 'lead_novo', statusFunil: 'Orçamento Enviado' });
  assert.equal(shouldAutoConvertOnStageChange(lead, 'Fechado', [], 'admin'), true);
  assert.equal(shouldAutoConvertOnStageChange(lead, 'Fechado', [], 'consultor'), true);
  assert.equal(shouldAutoConvertOnStageChange(lead, 'Fechado', [], 'assistente'), false);
  assert.equal(shouldAutoConvertOnStageChange(lead, 'Contatado', [], 'admin'), false);

  const existingClient = makeClient({ id: 'cli_1', email: 'maria@example.com' });
  assert.equal(shouldAutoConvertOnStageChange(lead, 'Fechado', [existingClient], 'admin'), false);
});

test('prioriza cliente ativo sobre arquivado e encontra match por telefone normalizado', () => {
  const lead = makeLead({ email: 'outro@example.com', whatsapp: '+55 (11) 98888-7777' });
  const archived = makeClient({ id: 'cli_old', whatsapp: '5511988887777', arquivado: true });
  const active = makeClient({ id: 'cli_active', whatsapp: '5511988887777', arquivado: false });
  assert.equal(findMatchingClientForLead(lead, [archived, active])?.id, 'cli_active');
});

test('buildClientPayloadFromLead garante limites estritos do firestore.rules e preserva dados do diagnóstico', () => {
  const longText = 'X'.repeat(500);
  const lead = makeLead({
    nome: 'A',
    email: '  MARIA@EXAMPLE.COM ',
    interesse: longText,
    cidadeUf: longText,
    lgpdVersao: 'v'.repeat(80),
    notaViabilidade: 88,
    subcategoriaSugerida: '15 - Acordo Mercosul',
    flagsRisco: ['Passaporte com validade curta'],
    respostasTriagem: {
      nome: 'Maria',
      whatsapp: '11988887777',
      email: 'maria@example.com',
      cidadeUf: 'SP',
      origem: 'Site',
      localizacao: 'No Brasil',
      nacionalidadeBrasileira: false,
      possuiSegundaNacionalidade: true,
      segundaNacionalidadeQual: 'Portuguesa',
      passaporteValidadeMeses: 24,
      vinculoFamiliarChile: false,
      vinculoFormalizado: false,
      objetivo: 'explorar',
      possuiOfertaTrabalhoFormal: false,
      possuiMatriculaReconhecida: false,
      possuiRendaPassiva: false,
      possuiCapitalComprovadoOrigem: false,
      titularTemResidenciaChile: false,
      escolaridadeNivel: 'pos_mestrado_doutorado',
      overstay: false,
      ordenAbandono: false,
      rejeicaoAnterior: false,
      antecedentesCriminais: false,
      morouOutroPaisUltimos5Anos: true,
      outrosPaisesResidencia: 'Espanha',
      familiaAcompanhante: false,
      quantidadeDependentes: 0,
      prazoPretendido: '1 a 3 meses',
      documentosJaPossui: [],
      lgpdAceito: true,
      lgpdVersao: '1.0',
    },
  });
  const payload = buildClientPayloadFromLead({
    clientId: 'cli_test',
    lead,
    modality: 'completa',
  });
  assert.ok(payload.nomeCompleto.length >= 2 && payload.nomeCompleto.length <= 200);
  assert.equal(payload.email, 'maria@example.com');
  assert.equal(payload.nacionalidade, 'Portuguesa');
  assert.equal(payload.escolaridade, 'Pós-graduação / Mestrado / Doutorado');
  assert.ok((payload.observacoes || '').includes('Espanha'));
  assert.ok((payload.observacoes || '').includes('Passaporte com validade curta'));
  assert.ok((payload.objetivoChile || '').length <= 200);
  assert.ok((payload.enderecoCompleto || '').length <= 300);
  assert.ok((payload.lgpdVersao || '').length <= 30);
  assert.equal(payload.arquivado, false);
});

test('resolveVisaCategoryForLead encontra categoria por código prefixo, texto "Subcategoria XX" ou nome', () => {
  const categories = [
    { id: 'v1', codigo: '02', nomePortugues: 'Atividades Lícitas Remuneradas', nomeEspanhol: 'Actividades Lícitas Remuneradas' },
    { id: 'v2', codigo: '15', nomePortugues: 'Acordo Mercosul', nomeEspanhol: 'Acuerdo Mercosur' },
  ] as VisaCategory[];

  assert.equal(
    resolveVisaCategoryForLead(makeLead({ subcategoriaSugerida: 'Subcategoria 02 — Trabalho' }), categories)?.id,
    'v1',
  );
  assert.equal(
    resolveVisaCategoryForLead(makeLead({ subcategoriaSugerida: 'Acordo Mercosul (Brasileiros)' }), categories)?.id,
    'v2',
  );
});

test('extractDependentsFromDiagnosticAnswers preserva dependentes sem nome com data de nascimento e faixa etária', () => {
  const deps = extractDependentsFromDiagnosticAnswers(
    {
      nome: 'Titular',
      whatsapp: '11988887777',
      email: 't@example.com',
      cidadeUf: 'SP',
      origem: 'Site',
      localizacao: 'No Brasil',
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
      familiaAcompanhante: true,
      quantidadeDependentes: 2,
      pessoasFamilia: [
        {
          papel: 'Dependente',
          nome: '',
          parentesco: 'Filho(a)',
          nacionalidadeBrasileira: true,
          dataNascimento: '2016-05-10',
          viajaComAmbosOsPais: false,
          possuiGuardaUnica: true,
        },
      ],
      prazoPretendido: '1 a 3 meses',
      documentosJaPossui: [],
      lgpdAceito: true,
      lgpdVersao: '1.0',
    },
    new Date('2026-12-12T00:00:00Z'),
  );

  assert.equal(deps.length, 2);
  assert.equal(deps[0].nome, 'Filho(a) 1');
  assert.equal(deps[0].dataNascimento, '2016-05-10');
  assert.equal(deps[0].idade, 10);
  assert.equal(deps[0].viajaComAmbosOsPais, false);
  assert.equal(deps[0].possuiGuardaUnica, true);
  assert.equal(deps[1].nome, 'Filho(a) 2');
});

test('lead conversion preserves titular dataNascimento, estadoCivil, tourist days, regulated profession, and dependent possuiDeficiencia', () => {
  const lead = makeLead({
    respostasTriagem: {
      nome: 'Dra. Carla',
      whatsapp: '11988887777',
      email: 'carla@example.com',
      cidadeUf: 'SP',
      origem: 'Site',
      localizacao: 'No Chile como turista',
      dataNascimentoTitular: '1988-03-14',
      estadoCivilTitular: 'Casado(a)',
      diasTuristaNoChile: 'ate_74',
      jaProrrogouTurismo: false,
      profissaoRegulamentada: true,
      nacionalidadeBrasileira: true,
      possuiSegundaNacionalidade: false,
      passaporteValidadeMeses: 24,
      vinculoFamiliarChile: false,
      vinculoFormalizado: false,
      objetivo: 'trabalho_formal',
      possuiOfertaTrabalhoFormal: true,
      possuiMatriculaReconhecida: false,
      possuiRendaPassiva: false,
      possuiCapitalComprovadoOrigem: false,
      titularTemResidenciaChile: false,
      overstay: false,
      ordenAbandono: false,
      rejeicaoAnterior: false,
      antecedentesCriminais: false,
      familiaAcompanhante: true,
      quantidadeDependentes: 1,
      pessoasFamilia: [
        {
          papel: 'Dependente',
          nome: 'Lucas Filho',
          parentesco: 'Filho(a)',
          nacionalidadeBrasileira: true,
          dataNascimento: '1997-01-10',
          possuiDeficiencia: true,
        },
      ],
      prazoPretendido: '1 a 3 meses',
      documentosJaPossui: [],
      lgpdAceito: true,
      lgpdVersao: '1.0',
    },
  });

  const payload = buildClientPayloadFromLead({ clientId: 'cli_leg', lead, modality: 'completa' });
  assert.equal(payload.dataNascimento, '1988-03-14');
  assert.equal(payload.estadoCivil, 'Casado(a)');
  assert.ok((payload.observacoes || '').includes('Até 74 dias'));
  assert.ok((payload.observacoes || '').includes('regulamentada'));

  const deps = extractDependentsFromDiagnosticAnswers(lead.respostasTriagem, new Date('2026-12-12T00:00:00Z'));
  assert.equal(deps.length, 1);
  assert.equal(deps[0].possuiDeficiencia, true);
});

