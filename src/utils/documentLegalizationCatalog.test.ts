import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientExtraDocumentsFromDiagnostic,
  buildMissingExtraCaseDocuments,
  DOCUMENT_LEGALIZATION_CATALOG,
  evaluateDocumentLegalizationPlan,
  getSuggestedExtraDocumentIds,
} from './documentLegalizationCatalog';
import type { CaseDocument } from '../types/domain';

test('diploma universitário exige Apostila de Haia e Tradução Oficial mesmo na rota Mercosul', () => {
  const plan = evaluateDocumentLegalizationPlan({
    selectedDocIds: ['doc_diploma_universitario', 'doc_historico_ementa_superior'],
    isMercosulRoute: true,
  });

  assert.equal(plan.totalDocumentos, 2);
  assert.equal(plan.totalApostilaObrigatoria, 2);
  assert.equal(plan.totalTraducaoObrigatoria, 2);
  assert.equal(plan.totalDispensadosTraducaoMercosul, 0);
  assert.ok(
    plan.alertasPraticos.some((a) => a.includes('5.852/2006') && a.includes('revalidação acadêmica')),
    'Deve alertar que o Decreto 5.852/2006 não dispensa tradução para revalidação acadêmica',
  );
  assert.ok(
    plan.itens.every((i) => i.ordemEmissao === 'emitir_primeiro'),
    'Diplomas e históricos não vencem em 60 dias e devem ser emitidos primeiro',
  );
});

test('certidão de nascimento e casamento aplicam dispensa de tradução no Mercosul e exigem tradução fora do Mercosul', () => {
  const mercosulPlan = evaluateDocumentLegalizationPlan({
    selectedDocIds: ['doc_certidao_nascimento', 'doc_certidao_casamento_auc'],
    isMercosulRoute: true,
  });

  assert.equal(mercosulPlan.totalApostilaObrigatoria, 2);
  assert.equal(mercosulPlan.totalDispensadosTraducaoMercosul, 2);
  assert.equal(mercosulPlan.totalTraducaoObrigatoria, 0);
  assert.equal(mercosulPlan.totalValidadeCurta60d, 2);

  const nonMercosulPlan = evaluateDocumentLegalizationPlan({
    selectedDocIds: ['doc_certidao_nascimento', 'doc_certidao_casamento_auc'],
    isMercosulRoute: false,
  });

  assert.equal(nonMercosulPlan.totalApostilaObrigatoria, 2);
  assert.equal(nonMercosulPlan.totalDispensadosTraducaoMercosul, 0);
  assert.equal(nonMercosulPlan.totalTraducaoObrigatoria, 2);
});

test('CNH aplica acordo bilateral Brasil–Chile (Decreto 9.313/2018) e terceiro país exige apostila e tradução', () => {
  const plan = evaluateDocumentLegalizationPlan({
    selectedDocIds: ['doc_cnh_canje', 'doc_antecedentes_terceiro_pais'],
    isMercosulRoute: true,
  });

  const cnh = plan.itens.find((i) => i.catalogId === 'doc_cnh_canje');
  const terceiro = plan.itens.find((i) => i.catalogId === 'doc_antecedentes_terceiro_pais');

  assert.ok(cnh);
  assert.equal(cnh.exigeApostila, 'obrigatoria');
  assert.match(cnh.fundamentoLegal, /9\.313\/2018/);

  assert.ok(terceiro);
  assert.equal(terceiro.exigeApostila, 'obrigatoria');
  assert.equal(terceiro.exigeTraducao, 'obrigatoria_oficial');
  assert.equal(terceiro.validadeDias, 60);
});

test('documentos personalizados em texto livre são classificados com regras conservadoras e deduplicados', () => {
  const plan = evaluateDocumentLegalizationPlan({
    selectedDocIds: ['doc_diploma_universitario'],
    customDocumentsText: 'Diploma de Pós-Graduação em Direito, Certidão de Óbito, Carteira da OAB',
    isMercosulRoute: true,
  });

  assert.equal(plan.totalDocumentos, 4);
  const pos = plan.itens.find((i) => i.nome.includes('Pós-Graduação'));
  const obito = plan.itens.find((i) => i.nome.includes('Óbito'));
  assert.ok(pos);
  assert.equal(pos.exigeApostila, 'obrigatoria');
  assert.equal(pos.exigeTraducao, 'obrigatoria_oficial');
  assert.ok(obito);
  assert.equal(obito.exigeApostila, 'obrigatoria');
  assert.equal(obito.exigeTraducao, 'dispensada_mercosul');
});

test('sugestões automáticas adaptam-se à escolaridade, família com menor e 3º país', () => {
  const ids = getSuggestedExtraDocumentIds({
    escolaridadeNivel: 'pos_mestrado_doutorado',
    morouOutroPaisUltimos5Anos: true,
    familiaAcompanhante: true,
    composicaoFamiliar: 'familia_com_filhos',
    pessoasFamilia: [
      {
        nome: 'Pedro',
        papel: 'Dependente',
        parentesco: 'Filho(a)',
        nacionalidadeBrasileira: true,
        idade: 10,
        viajaComAmbosOsPais: false,
      },
    ],
  });

  assert.ok(ids.includes('doc_diploma_universitario'));
  assert.ok(ids.includes('doc_historico_ementa_superior'));
  assert.ok(ids.includes('doc_antecedentes_terceiro_pais'));
  assert.ok(ids.includes('doc_historico_escolar_basico'));
  assert.ok(ids.includes('doc_autorizacao_menor_guarda'));
});

test('conversão para CaseDocument evita duplicatas e preserva apostila/tradução/base legal', () => {
  const planItems = buildClientExtraDocumentsFromDiagnostic({
    documentosComplementares: ['doc_diploma_universitario', 'doc_cnh_canje'],
    outrosDocumentosDescricao: 'Certificado de Especialização em Engenharia',
  });
  assert.equal(planItems.length, 3);

  const evaluated = evaluateDocumentLegalizationPlan({
    clientPlanItems: planItems,
    isMercosulRoute: true,
  });

  const existing: CaseDocument[] = [
    {
      id: 'doc_existing',
      caseId: 'case_1',
      clientId: 'cli_1',
      pessoa: 'Titular',
      nomeDocumento: 'Diploma Universitário (Graduação, Pós, Mestrado ou Doutorado)',
      categoriaDoc: 'Profissional/Financeiro',
      etapaEsteira: '1 Aguardando Envio',
      ordemEmissao: 1,
      status: 'Pendente',
      validadeDias: 0,
      apostilado: false,
      traduzido: false,
      exigeApostila: true,
      exigeTraducao: true,
      obrigatorio: false,
      peso: 2,
      versao: 1,
    },
  ];

  let seq = 1;
  const created = buildMissingExtraCaseDocuments({
    caseId: 'case_1',
    clientId: 'cli_1',
    evaluatedItems: evaluated.itens,
    existingCaseDocs: existing,
    makeDocId: () => `doc_new_${seq++}`,
  });

  assert.equal(created.length, 2, 'Deve pular o diploma já existente no checklist do caso');
  assert.ok(created.every((d) => (d.observacoes || '').includes('Base legal:')));
  assert.ok(DOCUMENT_LEGALIZATION_CATALOG.length >= 18);
});
