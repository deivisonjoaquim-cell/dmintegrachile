import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { DiagnosticAnswers } from '../types/domain';
import {
  buildPlainLegalRulesForProfile,
  getStepPlainLegalTip,
} from './diagnosticLegalGuide';

const baseAnswers: DiagnosticAnswers = {
  nome: 'Mariana Souza',
  email: 'mariana@example.com',
  whatsapp: '+5511999990000',
  cidadeUf: 'São Paulo/SP',
  origem: 'Site',
  localizacao: 'No Brasil',
  nacionalidadeBrasileira: true,
  possuiSegundaNacionalidade: false,
  passaporteValidadeMeses: 24,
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
  familiaAcompanhante: false,
  quantidadeDependentes: 0,
  prazoPretendido: '3 a 6 meses',
  documentosJaPossui: [],
  lgpdAceito: true,
  lgpdVersao: '1.0',
};

describe('diagnosticLegalGuide — Plain-language legal rules alignment', () => {
  it('applies Mercosul, translation waiver (Dec. 5.852/2006), 60-day PF validity (D.S. 177/2022) and Haia rules for Brazilian abroad', () => {
    const rules = buildPlainLegalRulesForProfile(baseAnswers);
    const ids = rules.map((r) => r.id);

    assert.ok(ids.includes('ley21325_art69_exterior'));
    assert.ok(ids.includes('mercosul_acordo_residencia'));
    assert.ok(ids.includes('mercosul_dispensa_traducao'));
    assert.ok(ids.includes('ds177_antecedentes_60d'));
    assert.ok(ids.includes('ds296_prazos_pos_aprovacao'));
    assert.ok(ids.includes('dec9313_cnh_chile'));
    assert.ok(ids.includes('lgpd_privacidade'));
    assert.ok(!ids.includes('ley21655_impedimentos'));
  });

  it('triggers tourist Art. 69/107 warning when inside Chile without family tie or residency', () => {
    const rules = buildPlainLegalRulesForProfile({
      ...baseAnswers,
      localizacao: 'No Chile como turista',
      vinculoFamiliarChile: false,
    });

    const touristRule = rules.find((r) => r.id === 'ley21325_art69_turista');
    assert.ok(touristRule);
    assert.equal(touristRule.tone, 'atencao');
    assert.match(touristRule.norma, /21\.325/);
  });

  it('triggers Art. 40 minor fee exemption, Ley 21.655 irregular warning, diploma revalidation and INSS-AFP agreement when applicable', () => {
    const rules = buildPlainLegalRulesForProfile({
      ...baseAnswers,
      composicaoFamiliar: 'familia_com_filhos',
      familiaAcompanhante: true,
      quantidadeDependentes: 2,
      ingressoPassoNaoHabilitado: true,
      escolaridadeNivel: 'superior',
      profissaoRegulamentada: true,
      objetivo: 'aposentado_renda',
      possuiRendaPassiva: true,
      jaTeveResidenciaDefinitiva: true,
    });

    const ids = rules.map((r) => r.id);
    assert.ok(ids.includes('ley21325_art40_menores'));
    assert.ok(ids.includes('ley21655_impedimentos'));
    assert.ok(ids.includes('dfl3_revalidacao_diploma'));
    assert.ok(ids.includes('dec6976_previdencia'));
    assert.ok(ids.includes('ley21325_definitiva_janela'));
  });

  it('returns plain-language legal tips for all 4 diagnostic steps', () => {
    for (const step of [1, 2, 3, 4] as const) {
      const tip = getStepPlainLegalTip(step, baseAnswers);
      assert.equal(tip.step, step);
      assert.ok(tip.title.length > 10);
      assert.ok(tip.summary.length > 20);
      assert.ok(tip.lawTag.length > 5);
    }

    const step2InChile = getStepPlainLegalTip(2, {
      ...baseAnswers,
      localizacao: 'No Chile como turista',
    });
    assert.match(step2InChile.summary, /Art\. 69/i);
  });
});
