import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDependentDocumentPlan,
  buildMissingDependentCaseDocuments,
  calculateDependentAge,
  classifyDependentAgeProfile,
} from './dependentDocumentRules';
import { calculateAgeFromBirthDate, normalizeDateInputValue } from './dateUtils';
import type { CaseDocument, Dependent } from '../types/domain';

const REF_DATE = new Date('2026-06-15T12:00:00Z');

describe('dateUtils — normalizeDateInputValue & calculateAgeFromBirthDate', () => {
  it('normaliza datas YYYY-MM-DD, DD/MM/YYYY e timestamps ISO sem retornar vazio', () => {
    assert.equal(normalizeDateInputValue('1992-05-14'), '1992-05-14');
    assert.equal(normalizeDateInputValue('14/05/1992'), '1992-05-14');
    assert.equal(normalizeDateInputValue('1992-05-14T15:30:00.000Z'), '1992-05-14');
    assert.equal(normalizeDateInputValue(''), '');
    assert.equal(normalizeDateInputValue(undefined), '');
  });

  it('calcula idade exata considerando se já fez aniversário no ano', () => {
    assert.equal(calculateAgeFromBirthDate('2016-06-10', REF_DATE), 10);
    assert.equal(calculateAgeFromBirthDate('2016-06-20', REF_DATE), 9);
    assert.equal(calculateAgeFromBirthDate('15/06/2008', REF_DATE), 18);
  });
});

describe('dependentDocumentRules — classificação etária e documentos SERMIG', () => {
  it('isenta menor de 18 anos de Antecedentes Criminais e exige autorização de viagem quando não viaja com ambos os pais', () => {
    const plan = buildDependentDocumentPlan(
      {
        nomeCompleto: 'Lucas Silva',
        parentesco: 'Filho(a)',
        dataNascimento: '2016-04-10',
        nacionalidade: 'Brasileira',
        viajaComAmbosOsPais: false,
      },
      { referenceDate: REF_DATE },
    );

    assert.equal(plan.profile.idadeExata, 10);
    assert.equal(plan.profile.bracket, 'menor_18');
    assert.equal(plan.profile.isentoAntecedentes, true);
    assert.equal(plan.profile.exigeAutorizacaoViagem, true);
    assert.equal(
      plan.obrigatorios.some((d) => d.codigo === 'DEP_ANTECEDENTES_PF'),
      false,
    );
    assert.equal(
      plan.obrigatorios.some((d) => d.codigo === 'DEP_AUTORIZACAO_VIAGEM_PAIS'),
      true,
    );
    assert.equal(
      plan.obrigatorios.some((d) => d.codigo === 'DEP_CERTIDAO_NASCIMENTO'),
      true,
    );
    assert.equal(plan.isentos.length, 1);
    assert.match(plan.isentos[0].nomeDocumento, /Antecedentes/i);
  });

  it('quando menor tem guarda exclusiva, exige sentença judicial/óbito em vez de autorização bilateral', () => {
    const plan = buildDependentDocumentPlan(
      {
        nomeCompleto: 'Sofia Costa',
        parentesco: 'Filho(a)',
        dataNascimento: '2019-09-01',
        nacionalidade: 'Brasileira',
        possuiGuardaUnica: true,
      },
      { referenceDate: REF_DATE },
    );

    assert.equal(plan.profile.bracket, 'menor_18');
    assert.equal(plan.profile.isentoAntecedentes, true);
    assert.equal(
      plan.obrigatorios.some((d) => d.codigo === 'DEP_SENTENCA_GUARDA'),
      true,
    );
    assert.equal(
      plan.obrigatorios.some((d) => d.codigo === 'DEP_AUTORIZACAO_VIAGEM_PAIS'),
      false,
    );
  });

  it('filho estudante de 18 a 24 anos exige Antecedentes PF (60d) + Comprovante de Matrícula (Art. 74 Ley 21.325)', () => {
    const plan = buildDependentDocumentPlan(
      {
        nomeCompleto: 'Pedro Lima',
        parentesco: 'Filho(a)',
        dataNascimento: '2005-03-15',
        estudante: true,
        nacionalidade: 'Brasileira',
      },
      { referenceDate: REF_DATE },
    );

    assert.equal(plan.profile.idadeExata, 21);
    assert.equal(plan.profile.bracket, 'jovem_18_24_estudante');
    assert.equal(plan.profile.elegivelComoDependente, true);
    assert.equal(plan.profile.isentoAntecedentes, false);
    assert.equal(plan.profile.exigeComprovacaoEstudos, true);
    assert.equal(
      plan.obrigatorios.some((d) => d.codigo === 'DEP_ANTECEDENTES_PF' && d.validadeDias === 60),
      true,
    );
    assert.equal(
      plan.obrigatorios.some((d) => d.codigo === 'DEP_COMPROVANTE_ESTUDOS'),
      true,
    );
  });

  it('filho 18-24 NÃO estudante ou >= 25 anos gera alerta de inelegibilidade como dependente e sugere Mercosul 15', () => {
    const prof21NaoEstudante = classifyDependentAgeProfile(
      {
        nomeCompleto: 'Rafael Mendes',
        parentesco: 'Filho(a)',
        dataNascimento: '2005-01-10',
        estudante: false,
        nacionalidade: 'Brasileira',
      },
      REF_DATE,
    );
    assert.equal(prof21NaoEstudante.bracket, 'maior_inelegivel_dependente');
    assert.equal(prof21NaoEstudante.elegivelComoDependente, false);
    assert.match(prof21NaoEstudante.alertaElegibilidade || '', /Subcategoria 15/i);

    const prof26 = classifyDependentAgeProfile(
      {
        nomeCompleto: 'Camila Mendes',
        parentesco: 'Filho(a)',
        dataNascimento: '1999-11-20',
        estudante: true,
        nacionalidade: 'Brasileira',
      },
      REF_DATE,
    );
    assert.equal(prof26.idadeExata, 26);
    assert.equal(prof26.bracket, 'maior_inelegivel_dependente');
    assert.equal(prof26.elegivelComoDependente, false);
    assert.match(prof26.alertaElegibilidade || '', /24 anos/i);
  });

  it('cônjuge adulto exige Certidão de Casamento/União Civil apostilada, Antecedentes PF (60d) e Declaração de Expensas', () => {
    const plan = buildDependentDocumentPlan(
      {
        nomeCompleto: 'Mariana Souza',
        parentesco: 'Cônjuge',
        dataNascimento: '1990-08-22',
        nacionalidade: 'Brasileira',
      },
      { referenceDate: REF_DATE },
    );

    assert.equal(plan.profile.idadeExata, 35);
    assert.equal(plan.profile.bracket, 'adulto_18_mais');
    assert.equal(plan.profile.isentoAntecedentes, false);
    assert.equal(
      plan.obrigatorios.some((d) => d.codigo === 'DEP_CERTIDAO_CASAMENTO'),
      true,
    );
    assert.equal(
      plan.obrigatorios.some((d) => d.codigo === 'DEP_ANTECEDENTES_PF'),
      true,
    );
    assert.equal(
      plan.obrigatorios.some((d) => d.codigo === 'DEP_DECLARACAO_EXPENSAS'),
      true,
    );
  });

  it('usa idade legada como fallback quando dataNascimento ainda não foi preenchida', () => {
    assert.equal(calculateDependentAge({ idade: 12 }, REF_DATE), 12);
    const plan = buildDependentDocumentPlan(
      { nomeCompleto: 'João', parentesco: 'Filho(a)', idade: 15 },
      { referenceDate: REF_DATE },
    );
    assert.equal(plan.profile.bracket, 'menor_18');
    assert.equal(plan.profile.isentoAntecedentes, true);
  });

  it('buildMissingDependentCaseDocuments gera apenas itens faltantes sem duplicar existentes', () => {
    const dep: Dependent = {
      id: 'dep_1',
      clientId: 'cli_1',
      nomeCompleto: 'Lucas Silva',
      parentesco: 'Filho(a)',
      dataNascimento: '2016-04-10',
      nacionalidade: 'Brasileira',
      viajaComAmbosOsPais: false,
    };
    const existingDocs: CaseDocument[] = [
      {
        id: 'doc_existing',
        caseId: 'case_1',
        clientId: 'cli_1',
        pessoa: 'Lucas Silva',
        nomeDocumento: 'Passaporte válido',
        categoriaDoc: 'Identidade',
        etapaEsteira: '6 Aprovado para Protocolo',
        ordemEmissao: 1,
        status: 'Aprovado',
        validadeDias: 0,
        apostilado: false,
        traduzido: false,
        exigeApostila: false,
        exigeTraducao: false,
        obrigatorio: true,
        peso: 5,
        versao: 1,
        updatedAt: '2026-06-01T00:00:00Z',
      },
    ];

    let seq = 0;
    const missing = buildMissingDependentCaseDocuments({
      dependent: dep,
      activeCase: { id: 'case_1', clientId: 'cli_1' },
      existingDocs,
      makeIdFn: (p) => `${p}_${++seq}`,
      referenceDate: REF_DATE,
    });

    assert.equal(missing.some((d) => /passaporte/i.test(d.nomeDocumento)), false);
    assert.equal(missing.some((d) => /antecedentes/i.test(d.nomeDocumento)), false);
    assert.equal(missing.some((d) => /nascimento/i.test(d.nomeDocumento)), true);
    assert.equal(missing.some((d) => /autoriza/i.test(d.nomeDocumento)), true);
  });

  it('filho adulto com deficiência (Art. 74 Ley 21.325) permanece elegível sem limite de idade e inclui laudo apostilado', () => {
    const plan = buildDependentDocumentPlan(
      {
        nomeCompleto: 'Gabriel Rocha',
        parentesco: 'Filho(a)',
        dataNascimento: '1998-02-10',
        possuiDeficiencia: true,
        nacionalidade: 'Brasileira',
      },
      { referenceDate: REF_DATE },
    );

    assert.equal(plan.profile.idadeExata, 28);
    assert.equal(plan.profile.bracket, 'adulto_com_deficiencia');
    assert.equal(plan.profile.elegivelComoDependente, true);
    assert.equal(
      plan.obrigatorios.some((d) => d.codigo === 'DEP_LAUDO_DEFICIENCIA' && d.exigeApostila),
      true,
    );
  });
});
