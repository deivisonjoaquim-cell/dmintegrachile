import assert from 'node:assert/strict';
import test from 'node:test';
import type { Partner, PartnerProposal } from '../types/domain';
import {
  buildClientPartnerReferralMessage,
  buildEcosystemGapDraft,
  buildPartnerDraftFromProposal,
  buildPartnerGmailDirectUrl,
  buildPartnerOnboardingMessage,
  buildPartnerProposalsCsv,
  buildPartnersCsv,
  buildPartnerWhatsappDirectUrl,
  buildProposalResponseMessage,
  computePartnerCurrencyBreakdown,
  computePartnerEcosystemCoverage,
  computePartnerHealthSummary,
  computeProposalPipelineCounts,
  countUrgentSlaProposals,
  evaluatePartnerCompleteness,
  filterAdminPartners,
  filterAdminProposals,
  findPotentialDuplicatePartners,
  getAvailableStatusTransitions,
  getProposalWaitingDays,
  getPublishedPartnersWithWarnings,
  normalizePartnerProposalRecord,
  normalizePartnerProposalStatus,
  PROPOSAL_PIPELINE_ORDER,
  resolveFirstMissingPartnerSection,
  sortAdminPartners,
  validatePartnerFormDraft,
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

test('normalizePartnerProposalStatus maps canonical and legacy statuses consistently', () => {
  assert.deepEqual([...PROPOSAL_PIPELINE_ORDER], ['Pendente', 'Em Análise', 'Aprovado', 'Arquivado']);
  assert.equal(normalizePartnerProposalStatus('Pendente'), 'Pendente');
  assert.equal(normalizePartnerProposalStatus('Nova'), 'Pendente');
  assert.equal(normalizePartnerProposalStatus(''), 'Pendente');
  assert.equal(normalizePartnerProposalStatus('Em Análise'), 'Em Análise');
  assert.equal(normalizePartnerProposalStatus('Aprovado'), 'Aprovado');
  assert.equal(normalizePartnerProposalStatus('Aprovada'), 'Aprovado');
  assert.equal(normalizePartnerProposalStatus('Arquivado'), 'Arquivado');
  assert.equal(normalizePartnerProposalStatus('Recusada'), 'Arquivado');

  assert.deepEqual(getAvailableStatusTransitions('Pendente'), ['Em Análise', 'Aprovado', 'Arquivado']);
  assert.deepEqual(getAvailableStatusTransitions('Arquivado'), ['Pendente', 'Em Análise', 'Aprovado']);
});

test('computeProposalPipelineCounts and filterAdminProposals prioritize open intake across all 4 stages', () => {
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
      status: 'Aprovado',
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
      status: 'Pendente',
      createdAt: '2026-11-20T10:00:00Z',
    },
    {
      id: 'pr4',
      nome_empresa: 'Santiago Tax & SpA',
      categoria: 'Contabilidade / Abertura Empresa',
      pais: 'Chile',
      cidade: 'Las Condes',
      responsavel: 'Matías',
      whatsapp: '+56977776666',
      email: 'matias@santiagotax.cl',
      moeda: 'CLP',
      proposta: 'Desconto 10% abertura SpA',
      mensagem: 'Contabilidade especializada para brasileiros.',
      status: 'Em Análise',
      createdAt: '2026-11-18T10:00:00Z',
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
      status: 'Arquivado',
      createdAt: '2026-11-10T10:00:00Z',
    },
  ];

  const counts = computeProposalPipelineCounts(sample);
  assert.equal(counts.total, 4);
  assert.equal(counts.Pendente, 1);
  assert.equal(counts['Em Análise'], 1);
  assert.equal(counts.Aprovado, 1);
  assert.equal(counts.Arquivado, 1);
  assert.equal(counts.openCount, 2);
  assert.equal(counts.conversionRatePct, 50);

  // Legacy statuses still count properly
  const legacyCounts = computeProposalPipelineCounts([
    { status: 'Nova' },
    { status: 'Em Análise' },
    { status: 'Aprovada' },
    { status: 'Recusada' },
  ]);
  assert.equal(legacyCounts.Pendente, 1);
  assert.equal(legacyCounts['Em Análise'], 1);
  assert.equal(legacyCounts.Aprovado, 1);
  assert.equal(legacyCounts.Arquivado, 1);
  assert.equal(legacyCounts.openCount, 2);

  const normalizedLegacy = normalizePartnerProposalRecord({ ...sample[1], status: 'Nova' });
  assert.equal(normalizedLegacy.status, 'Pendente');

  const sortedAll = filterAdminProposals(sample, { search: '', status: 'Todas' });
  assert.deepEqual(
    sortedAll.map((p) => p.id),
    ['pr2', 'pr4', 'pr1', 'pr3'],
  );

  const filteredArchived = filterAdminProposals(sample, { search: '', status: 'Arquivado' });
  assert.deepEqual(
    filteredArchived.map((p) => p.id),
    ['pr3'],
  );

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

test('filterAdminPartners supports statusHomologacao, macroGroup, visibility, incompleteOnly, and search', () => {
  const list = [FULL_PARTNER, INCOMPLETE_PARTNER, HR_PARTNER];
  const baseFilters = {
    search: '',
    pais: 'Todos' as const,
    categoria: 'Todas',
    tipoParceiro: 'Todos' as const,
    macroGroup: 'Todos' as const,
    statusHomologacao: 'Todos' as const,
    visibility: 'Todos' as const,
    incompleteOnly: false,
    sortBy: 'avaliacao' as const,
  };

  assert.deepEqual(
    filterAdminPartners(list, { ...baseFilters, statusHomologacao: 'Em Análise' }).map((p) => p.id),
    ['p2'],
  );
  assert.deepEqual(
    filterAdminPartners(list, { ...baseFilters, macroGroup: 'RH' }).map((p) => p.id),
    ['p3'],
  );
  assert.deepEqual(
    filterAdminPartners(list, { ...baseFilters, incompleteOnly: true }).map((p) => p.id),
    ['p2'],
  );
  assert.deepEqual(
    filterAdminPartners(list, { ...baseFilters, search: '+56911112222', tipoParceiro: 'Imobiliário' }).map((p) => p.id),
    ['p1'],
  );
});

test('findPotentialDuplicatePartners flags matching names, emails, and WhatsApp digits while ignoring self', () => {
  const list = [FULL_PARTNER, INCOMPLETE_PARTNER];

  const byNameAndPhone = findPotentialDuplicatePartners(list, {
    id: 'p_new',
    nome: 'Andes Imoveis',
    whatsapp: '+56 9 1111-2222',
  });
  assert.equal(byNameAndPhone.length, 1);
  assert.equal(byNameAndPhone[0].partner.id, 'p1');
  assert.ok(byNameAndPhone[0].reasons.includes('Nome semelhante'));
  assert.ok(byNameAndPhone[0].reasons.includes('Mesmo WhatsApp'));

  const selfEdit = findPotentialDuplicatePartners(list, {
    id: 'p1',
    nome: FULL_PARTNER.nome,
    email: FULL_PARTNER.email,
    whatsapp: FULL_PARTNER.whatsapp,
  });
  assert.equal(selfEdit.length, 0);
});

test('validatePartnerFormDraft blocks blank names/bad URLs and surfaces publish readiness warnings', () => {
  const badDraft = validatePartnerFormDraft({
    nome: '   ',
    email: 'invalido',
    siteInstagram: 'javascript:alert(1)',
    recomendadoAosClientes: true,
    statusHomologacao: 'Ativo/Indicado',
  });
  assert.equal(badDraft.valid, false);
  assert.equal(badDraft.errors.length, 3);

  const thinPublish = validatePartnerFormDraft({
    nome: 'Parceiro Teste',
    recomendadoAosClientes: true,
    statusHomologacao: 'Ativo/Indicado',
    descricaoPublica: 'Curta',
  });
  assert.equal(thinPublish.valid, true);
  assert.ok(thinPublish.publishWarnings.length >= 2);

  const fullOk = validatePartnerFormDraft(FULL_PARTNER);
  assert.equal(fullOk.valid, true);
  assert.equal(fullOk.errors.length, 0);
  assert.equal(fullOk.publishWarnings.length, 0);
});

test('computePartnerEcosystemCoverage tracks open B2B proposals per pillar and getProposalWaitingDays computes SLA age', () => {
  const openJurProp: PartnerProposal = {
    id: 'pr_jur_1',
    nome_empresa: 'Andes Legal SpA',
    categoria: 'Escritório de Advocacia',
    pais: 'Chile',
    cidade: 'Santiago',
    responsavel: 'Clara',
    whatsapp: '+56922223333',
    email: 'clara@andeslegal.cl',
    moeda: 'CLP',
    proposta: '10% honorários',
    mensagem: 'Direito empresarial',
    status: 'Pendente',
    createdAt: '2026-11-01T10:00:00Z',
  };
  const newerPendProp: PartnerProposal = {
    ...openJurProp,
    id: 'pr_jur_2',
    nome_empresa: 'Cordillera Legal',
    createdAt: '2026-11-05T10:00:00Z',
  };

  const cov = computePartnerEcosystemCoverage([FULL_PARTNER], [openJurProp, newerPendProp]);
  const jur = cov.find((c) => c.groupId === 'Juridico');
  assert.equal(jur?.hasGap, true);
  assert.equal(jur?.openProposalCount, 2);

  const slaSorted = filterAdminProposals([newerPendProp, openJurProp], {
    search: '',
    status: 'Todas',
    macroGroup: 'Juridico',
    sortBy: 'sla_urgencia',
  });
  assert.deepEqual(
    slaSorted.map((p) => p.id),
    ['pr_jur_1', 'pr_jur_2'],
  );

  const nowMs = Date.parse('2026-11-06T12:00:00Z');
  assert.equal(getProposalWaitingDays(openJurProp, nowMs), 5);
  assert.equal(getProposalWaitingDays({ ...openJurProp, status: 'Aprovado' }, nowMs), null);

  assert.equal(countUrgentSlaProposals([openJurProp, newerPendProp], 3, nowMs), 1);
  const urgentOnly = filterAdminProposals(
    [openJurProp, newerPendProp],
    { search: '', status: 'Todas', urgentSlaOnly: true },
    nowMs,
  );
  assert.deepEqual(
    urgentOnly.map((p) => p.id),
    ['pr_jur_1'],
  );
});

test('bilingual referral, onboarding, proposal replies, and direct WhatsApp/Gmail URLs build safely', () => {
  const esImobReferral = buildClientPartnerReferralMessage(FULL_PARTNER, 'D&M Integra Chile', 'es');
  assert.match(esImobReferral, /Visa SERMIG y RUT/);
  assert.match(esImobReferral, /corredores inmobiliarios independientes/i);

  const esHrReferral = buildClientPartnerReferralMessage(HR_PARTNER, 'D&M Integra Chile', 'es');
  assert.match(esHrReferral, /consultoras de RR\.HH\. independientes/i);

  const onboardingPt = buildPartnerOnboardingMessage(FULL_PARTNER, 'D&M Integra Chile', 'pt-BR');
  assert.match(onboardingPt, /homologado\(a\) e publicado\(a\)/);

  const onboardingEs = buildPartnerOnboardingMessage(INCOMPLETE_PARTNER, 'D&M Integra Chile', 'es');
  assert.match(onboardingEs, /avanzando con la homologación/);

  const sampleProposal: PartnerProposal = {
    id: 'pr_msg_1',
    nome_empresa: 'Cordillera Reloc',
    categoria: 'Imobiliária',
    pais: 'Chile',
    cidade: 'Santiago',
    responsavel: 'Camila',
    whatsapp: '+56 9 1234-5678',
    email: 'camila@cordillera.cl',
    moeda: 'CLP',
    proposta: '10% comissão',
    mensagem: 'Atuação em Las Condes',
    status: 'Pendente',
    createdAt: '2026-11-01T10:00:00Z',
  };

  assert.match(buildProposalResponseMessage(sampleProposal, 'triagem').subject, /Em análise/);
  assert.match(buildProposalResponseMessage(sampleProposal, 'aprovado').subject, /Parceria Aprovada/);
  assert.match(buildProposalResponseMessage(sampleProposal, 'arquivado').body, /banco para futuras rodadas/);

  const waUrl = buildPartnerWhatsappDirectUrl('+56 9 1234-5678', 'Olá Camila!');
  assert.equal(waUrl, 'https://wa.me/56912345678?text=Ol%C3%A1%20Camila!');
  assert.equal(buildPartnerWhatsappDirectUrl('123'), null);

  const gmailUrl = buildPartnerGmailDirectUrl({
    to: 'camila@cordillera.cl',
    subject: 'Parceria D&M',
    body: 'Mensagem de teste',
  });
  assert.ok(gmailUrl?.startsWith('https://mail.google.com/mail/?'));
  assert.match(gmailUrl || '', /to=camila%40cordillera\.cl/);
  assert.equal(buildPartnerGmailDirectUrl({ to: 'email-invalido', subject: 'x', body: 'y' }), null);
});

test('partner section resolver, publish warning audit, currency breakdown, and CSV formula protection work accurately', () => {
  assert.equal(resolveFirstMissingPartnerSection(INCOMPLETE_PARTNER), 'identidade');
  assert.equal(
    resolveFirstMissingPartnerSection({
      ...FULL_PARTNER,
      cidadeRegiao: '',
    }),
    'contato',
  );
  assert.equal(
    resolveFirstMissingPartnerSection({
      ...FULL_PARTNER,
      tabelaValoresComissao: '',
    }),
    'comercial',
  );
  assert.equal(resolveFirstMissingPartnerSection(FULL_PARTNER), 'midia');

  const thinPublished: Partner = {
    ...FULL_PARTNER,
    id: 'p_thin',
    descricaoPublica: 'Curta',
    logoUrl: '',
    fotoProfissionalUrl: '',
  };
  const flagged = getPublishedPartnersWithWarnings([FULL_PARTNER, INCOMPLETE_PARTNER, thinPublished]);
  assert.equal(flagged.length, 1);
  assert.equal(flagged[0].partner.id, 'p_thin');
  assert.ok(flagged[0].warnings.length >= 2);

  const currencyRows = computePartnerCurrencyBreakdown([FULL_PARTNER, INCOMPLETE_PARTNER, HR_PARTNER]);
  assert.deepEqual(
    currencyRows.map((r) => [r.moeda, r.count, r.publishedCount]),
    [
      ['CLP', 2, 2],
      ['BRL', 1, 0],
      ['USD', 0, 0],
    ],
  );

  const formulaProposal: PartnerProposal = {
    id: 'pr_csv_1',
    nome_empresa: '=HYPERLINK("http://evil.example","Click")',
    categoria: 'Imobiliária',
    pais: 'Chile',
    cidade: 'Santiago',
    responsavel: '@admin',
    whatsapp: '+56912345678',
    email: 'test@example.cl',
    moeda: 'CLP',
    proposta: '-10% desconto',
    mensagem: 'ok',
    status: 'Nova' as PartnerProposal['status'],
    createdAt: '2026-11-01T10:00:00Z',
  };
  const proposalsCsv = buildPartnerProposalsCsv([formulaProposal]);
  assert.match(proposalsCsv, /^Empresa,Responsavel,Categoria,Pais/);
  assert.match(proposalsCsv, /"'=HYPERLINK/);
  assert.match(proposalsCsv, /'@admin/);
  assert.match(proposalsCsv, /'\+56912345678/);
  assert.match(proposalsCsv, /'-10% desconto/);
  assert.match(proposalsCsv, /,Pendente,/);
});

test('evaluatePartnerCompleteness returns 7 structured checks mapped to form sections', () => {
  const full = evaluatePartnerCompleteness(FULL_PARTNER);
  assert.equal(full.checks.length, 7);
  assert.ok(full.checks.every((c) => c.ok));

  const sections = new Set(full.checks.map((c) => c.section));
  assert.deepEqual([...sections].sort(), ['comercial', 'contato', 'identidade', 'midia']);

  const partial = evaluatePartnerCompleteness(INCOMPLETE_PARTNER);
  assert.equal(partial.checks.length, 7);
  const missingChecks = partial.checks.filter((c) => !c.ok);
  assert.equal(missingChecks.length, partial.missingLabels.length);
  assert.ok(missingChecks.some((c) => c.section === 'identidade'));
  assert.ok(missingChecks.some((c) => c.section === 'contato'));
  assert.ok(missingChecks.some((c) => c.section === 'comercial'));
  assert.ok(missingChecks.some((c) => c.section === 'midia'));
});

test('computePartnerHealthSummary and readyToPublishOnly filter track hidden publish-ready partners accurately', () => {
  const hiddenReady: Partner = {
    ...FULL_PARTNER,
    id: 'p_hidden_ready',
    recomendadoAosClientes: false,
  };
  const publishedNoWhatsappNoPhoto: Partner = {
    ...FULL_PARTNER,
    id: 'p_pub_gaps',
    whatsapp: '',
    logoUrl: '',
    fotoProfissionalUrl: '',
    tabelaValoresComissao: '',
  };
  const softDeleted: Partner = {
    ...FULL_PARTNER,
    id: 'p_deleted',
    deletedAt: '2026-11-01T00:00:00Z',
  };

  const list = [FULL_PARTNER, INCOMPLETE_PARTNER, hiddenReady, publishedNoWhatsappNoPhoto, softDeleted];
  const summary = computePartnerHealthSummary(list);

  assert.equal(summary.publishedCount, 2);
  assert.equal(summary.hiddenCount, 2);
  assert.equal(summary.readyToPublishHiddenCount, 1);
  assert.equal(summary.missingWhatsappPublishedCount, 1);
  assert.equal(summary.missingPhotoPublishedCount, 1);
  assert.equal(summary.missingCommissionCount, 2);

  const readyOnly = filterAdminPartners(list, {
    search: '',
    pais: 'Todos',
    categoria: 'Todas',
    tipoParceiro: 'Todos',
    macroGroup: 'Todos',
    statusHomologacao: 'Todos',
    visibility: 'Todos',
    incompleteOnly: false,
    readyToPublishOnly: true,
    sortBy: 'avaliacao',
  });
  assert.deepEqual(
    readyOnly.map((p) => p.id),
    ['p_hidden_ready'],
  );
});

test('English referral and onboarding messages generate clean trilingual copy', () => {
  const enImobReferral = buildClientPartnerReferralMessage(FULL_PARTNER, 'D&M Integra Chile', 'en');
  assert.match(enImobReferral, /SERMIG Visa & RUT/i);
  assert.match(enImobReferral, /independent real estate/i);

  const enHrReferral = buildClientPartnerReferralMessage(HR_PARTNER, 'D&M Integra Chile', 'en');
  assert.match(enHrReferral, /independent HR/i);

  const enOnboardingPublished = buildPartnerOnboardingMessage(FULL_PARTNER, 'D&M Integra Chile', 'en');
  assert.match(enOnboardingPublished, /accredited and live/i);

  const enOnboardingPending = buildPartnerOnboardingMessage(INCOMPLETE_PARTNER, 'D&M Integra Chile', 'en');
  assert.match(enOnboardingPending, /moving forward with accrediting/i);
});


