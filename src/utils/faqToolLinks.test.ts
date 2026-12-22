import test from 'node:test';
import assert from 'node:assert/strict';
import { matchFaqToToolCta } from './faqToolLinks';

test('matchFaqToToolCta maps apostila/traducao FAQ to checklist tool', () => {
  const cta = matchFaqToToolCta(
    'Quais documentos precisam de Apostila de Haia?',
    'Todos os documentos públicos exigem Apostila e alguns exigem tradução oficial.',
    'pt-BR',
  );
  assert.equal(cta.toolId, 'checklist_documental');
  assert.equal(cta.path, '/ferramentas?tool=checklist_documental');
  assert.match(cta.label, /Checklist/);
});

test('matchFaqToToolCta maps dependentes FAQ to diagnostic flow in es-CL', () => {
  const cta = matchFaqToToolCta(
    '¿Cómo funcionan las reglas para dependientes e hijos?',
    'La documentación varía por edad y vínculo familiar.',
    'es-CL',
  );
  assert.equal(cta.toolId, 'diagnostico');
  assert.equal(cta.path, '/diagnostico');
  assert.match(cta.label, /Diagnóstico/);
});

test('matchFaqToToolCta maps custos and UF questions to cost calculator', () => {
  const cta = matchFaqToToolCta('Quanto custa morar em Santiago em UF?', 'Calcule câmbio CLP e aluguel.', 'pt-BR');
  assert.equal(cta.toolId, 'calculadora_custos');
  assert.equal(cta.path, '/ferramentas?tool=calculadora_custos');
});

test('matchFaqToToolCta maps prazo and RUT questions to timeline tool', () => {
  const cta = matchFaqToToolCta('Quanto tempo demora para sair o RUT?', 'Após o Estampado e registro na PDI.', 'es-CL');
  assert.equal(cta.toolId, 'timeline_mudanca');
  assert.match(cta.label, /cronograma/i);
});

test('matchFaqToToolCta falls back to free quiz for general visa questions', () => {
  const cta = matchFaqToToolCta('Qual o melhor caminho para viver no Chile?', 'Depende do seu objetivo.', 'pt-BR');
  assert.equal(cta.toolId, 'quiz_visto');
  assert.equal(cta.path, '/ferramentas?tool=quiz_visto');
});

test('matchFaqToToolCta does not confuse "temporary" with "tempo" and maps tourist question to radar_risco', () => {
  const cta = matchFaqToToolCta(
    'Can I enter Chile as a tourist and apply for the Mercosur Visa from inside the country?',
    'Your first Mercosur Temporary Residency application must be submitted from outside Chile.',
    'en-US',
  );
  assert.equal(cta.toolId, 'radar_risco');
  assert.equal(cta.path, '/ferramentas?tool=radar_risco');
});
