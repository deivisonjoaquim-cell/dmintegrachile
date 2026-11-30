import assert from 'node:assert/strict';
import test from 'node:test';
import type { Partner, PartnerProposal } from '../types/domain';
import {
  buildClientPartnerReferralMessage,
  buildEcosystemGapDraft,
  buildPartnerDraftFromProposal,
  buildPartnersCsv,
  computePartnerEcosystemCoverage,
  computeProposalPipelineCounts,
  evaluatePartnerCompleteness,
  filterAdminProposals,
  sortAdminPartners,
} from './partnerAdminMetrics';

const FULL_PARTNER: Partner = {
  id: 'p1',
  nome: 'Andes Imóveis Santiago',
  tipoPessoa: 'Pessoa Jurídica',
  categoria: 'Imobiliária',
  pais: 'Chile',
  cidadeRegiao: 'Providencia, Santiago',
  contato: 'Rodrigo',
  whatsapp: '+56911112222',
  email: 'contato@andesimoveis.cl',
  siteInstagram: 'https://andesimoveis.cl',
  logoUrl: 'https://example.com/logo.png',
  fotoProfissionalUrl: 'https://example.com/foto-profissional.jpg',
  tipoParceiro: 'Imobiliário',
  selosValidacao: ['Selo Curadoria D&M', 'Atuação Local no Chile'],
  moedaNegociacao: 'CLP',
  tabelaValoresComissao: '15% sobre taxa de corretagem',
  condicoesParceria: 'Atendimento em português com contrato formal independente.',
  descricaoPublica: 'Corretor independente indicado para aluguel de médio e longo prazo em Santiago.',
  recomendadoAosClientes: true,
  avaliacao: 4.9,
  statusHomologacao: 'Ativo/Indicado',
  observacoes: 'Parceiro homologado com avaliação positiva.',
  createdAt: '2026-04-01T00:00:00Z',
};

const HR_PARTNER: Partner = {
  ...FULL_PARTNER,
  id: 'p3',
  nome: 'Andes Talent RH Chile',
  categoria: 'Recrutamento / RH',
  tipoParceiro: 'Recrutamento/RH',
  selosValidacao: ['Selo Curadoria D&M', 'Recrutamento & RH Validado'],
};

const INCOMPLETE_PARTNER: Partner = {
  id: 'p2',
  nome: 'Borges Traduções',
  tipoPessoa: 'Pessoa Física',
  categoria: 'Tradutor Juramentado',
  pais: 'Brasil',
  cidadeRegiao: '',
  contato: '',
  whatsapp: '',
  email: '',
  siteInstagram: '',
  moedaNegociacao: 'BRL',
  tabelaValoresComissao: '',
  condicoesParceria: '',
  descricaoPublica: '',
  recomendadoAosClientes: false,
  avaliacao: 5.0,
  statusHomologacao: 'Em Análise',
  observacoes: '',
  createdAt: '2026-05-01T00:00:00Z',
};

test('evaluatePartnerCompleteness scores profile fields accurately', () => {
  const full = evaluatePartnerCompleteness(FULL_PARTNER);
  assert.equal(full.scorePct, 100);
  assert.equal(full.missingLabels.length, 0);
  assert.equal(full.readyToPublish, true);

  const partial = evaluatePartnerCompleteness(INCOMPLETE_PARTNER);
  assert.ok(partial.scorePct < 50);
  assert.equal(partial.readyToPublish, false);
  assert.ok(partial.missingLabels.includes('Descrição pública'));
  assert.ok(partial.missingLabels.includes('Selos de validação'));
});

test('computePartnerEcosystemCoverage flags pillars with zero published partners', () => {
  const cov = computePartnerEcosystemCoverage([FULL_PARTNER, INCOMPLETE_PARTNER, HR_PARTNER]);
  const imob = cov.find((c) => c.groupId === 'Imobiliario');
  const rh = cov.find((c) => c.groupId === 'RH');
  const jur = cov.find((c) => c.groupId === 'Juridico');
  assert.equal(imob?.publishedCount, 1);
  assert.equal(imob?.hasGap, false);
  assert.equal(rh?.publishedCount, 1);
  assert.equal(rh?.hasGap, false);
  assert.equal(jur?.publishedCount, 0);
  assert.equal(jur?.hasGap, true);
});

test('sortAdminPartners, referral message disclaimer, and CSV export behave deterministically', () => {
  const byCompleteness = sortAdminPartners([INCOMPLETE_PARTNER, FULL_PARTNER], 'completude');
  assert.equal(byCompleteness[0].id, 'p1');

  const byRecent = sortAdminPartners([FULL_PARTNER, INCOMPLETE_PARTNER], 'recentes');
  assert.equal(byRecent[0].id, 'p2');

  const referral = buildClientPartnerReferralMessage(FULL_PARTNER);
  assert.match(referral, /Visto e RUT/);
  assert.match(referral, /parceiros imobiliários independentes/i);
  assert.doesNotMatch(referral, /moradia não é um serviço garantido|não garante moradia/i);
  assert.doesNotMatch(referral, /\bPDI\b/);

  const hrReferral = buildClientPartnerReferralMessage(HR_PARTNER);
  assert.match(hrReferral, /Visto e RUT/);
  assert.match(hrReferral, /empresas de RH independentes/i);
  assert.doesNotMatch(hrReferral, /\bPDI\b/);

  const csv = buildPartnersCsv([FULL_PARTNER, INCOMPLETE_PARTNER]);
  assert.match(csv, /^Nome,Tipo,Categoria,Pais/);
  assert.match(csv, /Selos de Validacao/);
  assert.match(csv, /Andes Imóveis Santiago/);
  assert.match(csv, /Selo Curadoria D&M \| Atuação Local no Chile/);
  assert.match(csv, /Publicado/);
});

test('computeProposalPipelineCounts and filterAdminProposals prioritize open intake', () => {
  const sample: PartnerProposal[] = [
    {
      id: 'pr1',
      nome_empresa: 'Cordillera Reloc',
      categoria: 'Imobiliária',
      pais: 'Chile',
      cidade: 'Santiago',
      responsavel: 'Camila',
      whatsapp: '+56912345678',
      email: 'camila@cordillera.cl',
      moeda: 'CLP',
      proposta: '10% de comissão sobre honorários',
      mensagem: 'Site/Instagram: https://cordillera.cl\nAtuamos em Las Condes.',
      status: 'Aprovada',
      createdAt: '2026-10-01T10:00:00Z',
    },
    {
      id: 'pr2',
      nome_empresa: 'TalentSul RH',
      categoria: 'Recrutamento / RH',
      pais: 'Ambos',
      cidade: 'São Paulo e Santiago',
      responsavel: 'Bruno',
      whatsapp: '+5511999990000',
      email: 'bruno@talentsul.com',
      moeda: 'BRL',
      proposta: '15% recolocação executiva',
      mensagem: 'Site/Instagram: @talentsul\nFoco em TI e engenharia.',
      status: 'Nova',
      createdAt: '2026-11-20T10:00:00Z',
    },
    {
      id: 'pr3',
      nome_empresa: 'LexAndes Advogados',
      categoria: 'Escritório de Advocacia',
      pais: 'Chile',
      cidade: 'Providencia',
      responsavel: 'Paula',
      whatsapp: '+56988887777',
      email: 'paula@lexandes.cl',
      moeda: 'USD',
      proposta: 'Consulta inicial bonificada',
      mensagem: 'Direito societário.',
      status: 'Recusada',
      createdAt: '2026-11-10T10:00:00Z',
    },
  ];

  const counts = computeProposalPipelineCounts(sample);
  assert.equal(counts.total, 3);
  assert.equal(counts.Nova, 1);
  assert.equal(counts.Aprovada, 1);
  assert.equal(counts.Recusada, 1);
  assert.equal(counts.openCount, 1);
  assert.equal(counts.conversionRatePct, 50);

  const sortedAll = filterAdminProposals(sample, { search: '', status: 'Todas' });
  assert.equal(sortedAll[0].id, 'pr2');
  assert.equal(sortedAll[1].id, 'pr1');

  const filteredChile = filterAdminProposals(sample, { search: 'cordillera', status: 'Todas', pais: 'Chile' });
  assert.equal(filteredChile.length, 1);
  assert.equal(filteredChile[0].id, 'pr1');

  const draft = buildPartnerDraftFromProposal(sample[1], 'part_test_1');
  assert.equal(draft.id, 'part_test_1');
  assert.equal(draft.nome, 'TalentSul RH');
  assert.equal(draft.tipoParceiro, 'Recrutamento/RH');
  assert.equal(draft.siteInstagram, 'https://instagram.com/talentsul');
  assert.match(draft.condicoesParceria, /Foco em TI e engenharia/);
  assert.equal(draft.statusHomologacao, 'Ativo/Indicado');
});

test('buildEcosystemGapDraft returns prefilled template for covered or fallback pillar gaps', () => {
  const rhDraft = buildEcosystemGapDraft('RH', 'part_rh_1');
  assert.equal(rhDraft.categoria, 'Recrutamento / RH');
  assert.equal(rhDraft.tipoParceiro, 'Recrutamento/RH');
  assert.equal(rhDraft.pais, 'Chile');

  const healthDraft = buildEcosystemGapDraft('SaudeEducacao', 'part_saude_1');
  assert.equal(healthDraft.categoria, 'Seguradora / Saúde');
  assert.equal(healthDraft.tipoParceiro, 'Saúde & Educação');
});
