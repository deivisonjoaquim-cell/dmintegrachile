import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToBuffer, type DocumentProps } from '@react-pdf/renderer';
import {
  DEFAULT_DIAGNOSTIC_RULE_VERSION,
  DEFAULT_EMPRESA_CONFIG,
  SEED_LEGAL_SOURCES,
  SEED_VISA_CATEGORIES,
  SEED_VISA_REQUIREMENTS,
} from '../data/seeds';
import type { Case, CaseDocument, Client, Dependent, Lead, ViabilityAssessment } from '../types/domain';
import { runDiagnosticEngine } from './diagnosticEngine';
import { buildBasicDiagnosticSummary, buildBasicLeadSummary } from './portalAccess';
import {
  buildConsolidatedDiagnosticFilename,
  buildConsolidatedDiagnosticSummary,
} from './consolidatedDiagnosticPdfModel';
import { ConsolidatedDiagnosticPdfDocument } from '../components/pdf/ConsolidatedDiagnosticPdfDocument';

const sampleLead: Lead = {
  id: 'lead_cons_1',
  nome: 'Lucas Mendes Ferreira',
  whatsapp: '+55 21 98888-7766',
  email: 'lucas.mendes@exemplo.com',
  cidadeUf: 'Rio de Janeiro/RJ',
  origem: 'Site',
  interesse: 'morar_brasil_chile',
  statusFunil: 'Contatado',
  prioridade: 'Alta',
  lgpdAceito: true,
  lgpdVersao: '1.0',
  lgpdData: '2026-11-10T10:00:00.000Z',
  subcategoriaSugerida: 'Acordo Mercosul',
  notaViabilidade: 88,
  confianca: 'Alta',
  versaoRegras: 'v2026.2',
  flagsRisco: ['Certidão de antecedentes PF exige emissão recente (janela de 60 dias).'],
  notas: 'Cliente pretende embarcar em março com cônjuge e filha menor.',
  respostasTriagem: {
    nome: 'Lucas Mendes Ferreira',
    whatsapp: '+55 21 98888-7766',
    email: 'lucas.mendes@exemplo.com',
    cidadeUf: 'Rio de Janeiro/RJ',
    origem: 'Site',
    localizacao: 'No Brasil',
    nacionalidadeBrasileira: true,
    possuiSegundaNacionalidade: false,
    passaporteValidadeMeses: 36,
    vinculoFamiliarChile: false,
    vinculoFormalizado: null,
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
    prazoPretendido: '3 a 6 meses',
    documentosJaPossui: ['Passaporte'],
    lgpdAceito: true,
    lgpdVersao: '1.0',
  },
  createdAt: '2026-11-10T10:00:00.000Z',
};

const sampleClient: Client = {
  id: 'cli_cons_1',
  nomeCompleto: 'Lucas Mendes Ferreira',
  cpf: '123.456.789-00',
  email: 'lucas.mendes@exemplo.com',
  whatsapp: '+55 21 98888-7766',
  profissao: 'Engenheiro de Software',
  enderecoCompleto: 'Rio de Janeiro/RJ',
  portalLiberado: true,
  statusAcessoPortal: 'Liberado',
  createdAt: '2026-11-12T10:00:00.000Z',
};

const sampleDependents: Dependent[] = [
  {
    id: 'dep_1',
    clientId: 'cli_cons_1',
    nomeCompleto: 'Camila Mendes',
    parentesco: 'Cônjuge',
    nacionalidade: 'Brasileira',
  },
];

const sampleCase: Case = {
  id: 'case_cons_1',
  titulo: 'Residência Temporal Mercosul — Família Mendes',
  clientId: 'cli_cons_1',
  tipoServico: 'Residência Temporal',
  etapaPipeline: 4,
  statusSermig: 'Não protocolado',
  portalLiberado: true,
  relatorioViabilidadeLiberado: true,
  prioridade: 'Alta',
  parecerConsultor: 'Priorizar certidão de casamento atualizada antes de agendar Apostila de Haia.',
  createdAt: '2026-11-12T11:00:00.000Z',
};

const sampleAssessment: ViabilityAssessment = {
  id: 'va_cons_1',
  caseId: 'case_cons_1',
  clientId: 'cli_cons_1',
  versao: 1,
  enquadramentoLegal: 'Plena elegibilidade pelo Acordo sobre Residência do Mercosul.',
  elegibilidadeRiscos: 'Sem impedimentos migratórios registrados.',
  fundamentacaoNormativa: 'Lei Nº 21.325 e Decreto Supremo Nº 177/2022.',
  recomendacoes: 'Sincronizar emissão dos Antecedentes PF com o protocolo digital no SERMIG.',
  notaGeral: 91,
  rascunhoIa: false,
  liberadoAoCliente: true,
  autorNome: 'Deivison Joaquim',
  createdAt: '2026-11-14T15:00:00.000Z',
};

const sampleDocs: CaseDocument[] = [
  {
    id: 'doc_cons_1',
    caseId: 'case_cons_1',
    clientId: 'cli_cons_1',
    pessoa: 'Titular',
    nomeDocumento: 'Certidão de Antecedentes Criminais (PF)',
    categoriaDoc: 'Antecedentes',
    etapaEsteira: '1 Aguardando Envio',
    ordemEmissao: 1,
    status: 'Pendente',
    validadeDias: 60,
    apostilado: false,
    traduzido: false,
    exigeApostila: true,
    exigeTraducao: false,
    obrigatorio: true,
    peso: 5,
    versao: 1,
  },
];

test('buildConsolidatedDiagnosticSummary consolidates full engine result, client data, recommendations, and assessments', () => {
  const answers = sampleLead.respostasTriagem!;
  const result = runDiagnosticEngine(
    answers,
    SEED_VISA_CATEGORIES,
    SEED_VISA_REQUIREMENTS,
    SEED_LEGAL_SOURCES,
    {
      ruleVersion: DEFAULT_DIAGNOSTIC_RULE_VERSION,
      custosPadrao: DEFAULT_EMPRESA_CONFIG.custosPadrao,
    },
  );
  const basicSummary = buildBasicDiagnosticSummary(result, answers);

  const model = buildConsolidatedDiagnosticSummary({
    empresa: DEFAULT_EMPRESA_CONFIG,
    client: sampleClient,
    dependents: sampleDependents,
    activeCase: sampleCase,
    lead: sampleLead,
    result,
    basicSummary,
    assessments: [sampleAssessment],
    docs: sampleDocs,
    generatedAtIso: '2026-11-30T14:00:00.000Z',
  });

  assert.equal(model.titular.nome, 'Lucas Mendes Ferreira');
  assert.equal(model.titular.email, 'lucas.mendes@exemplo.com');
  assert.ok(model.titular.grupoFamiliar.includes('Camila Mendes'));
  assert.ok(model.diagnostico.notaViabilidade !== null && model.diagnostico.notaViabilidade > 0);
  assert.ok(model.parametrosTriagem.length >= 5);
  assert.ok(model.checklistDocumentos.length === 1);
  assert.ok(model.pareceresConsultoria.length === 1);
  assert.equal(model.notaConsultor, sampleCase.parecerConsultor);
  assert.ok(model.referenciasLegais.length >= 2);
});

test('buildConsolidatedDiagnosticSummary handles free-mode basic lead summary without respostasTriagem gracefully', () => {
  const leadWithoutAnswers: Lead = { ...sampleLead, respostasTriagem: undefined };
  const basicSummary = buildBasicLeadSummary(leadWithoutAnswers);

  const model = buildConsolidatedDiagnosticSummary({
    empresa: DEFAULT_EMPRESA_CONFIG,
    userProfile: { nome: 'Lucas Mendes', email: 'lucas.mendes@exemplo.com' },
    lead: leadWithoutAnswers,
    basicSummary,
    generatedAtIso: '2026-11-30T14:00:00.000Z',
  });

  assert.equal(model.titular.nome, 'Lucas Mendes Ferreira');
  assert.equal(model.diagnostico.notaViabilidade, 88);
  assert.equal(model.diagnostico.subcategoriaNome, 'Acordo Mercosul');
  assert.ok(model.recomendacoes.roteiroFases.length === 4);
  assert.ok(model.alertas.length >= 1);
});

test('buildConsolidatedDiagnosticFilename formats clean standardized PDF filename', () => {
  const filename = buildConsolidatedDiagnosticFilename('Lucas Mendes Ferreira', '2026-11-30T14:00:00.000Z');
  assert.ok(filename.endsWith('.pdf'));
  assert.ok(filename.includes('RESUMO_DIAGNOSTICO_MIGRATORIO'));
  assert.ok(filename.includes('2026-11-30'));
});

test('ConsolidatedDiagnosticPdfDocument renders a valid multi-section PDF buffer via @react-pdf/renderer', async () => {
  const answers = sampleLead.respostasTriagem!;
  const result = runDiagnosticEngine(
    answers,
    SEED_VISA_CATEGORIES,
    SEED_VISA_REQUIREMENTS,
    SEED_LEGAL_SOURCES,
    {
      ruleVersion: DEFAULT_DIAGNOSTIC_RULE_VERSION,
      custosPadrao: DEFAULT_EMPRESA_CONFIG.custosPadrao,
    },
  );
  const basicSummary = buildBasicDiagnosticSummary(result, answers);

  const pdfBuf = await renderToBuffer(
    React.createElement(ConsolidatedDiagnosticPdfDocument, {
      empresa: DEFAULT_EMPRESA_CONFIG,
      client: sampleClient,
      dependents: sampleDependents,
      activeCase: sampleCase,
      lead: sampleLead,
      result,
      basicSummary,
      assessments: [sampleAssessment],
      docs: sampleDocs,
      generatedAtIso: '2026-11-30T14:00:00.000Z',
    }) as React.ReactElement<DocumentProps>,
  );

  assert.ok(pdfBuf.subarray(0, 5).toString('utf8').startsWith('%PDF-'));
  assert.ok(pdfBuf.byteLength > 2000, `Expected PDF > 2000 bytes, got ${pdfBuf.byteLength}`);
});
