import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeB2BProspect,
  B2B_CAMPAIGN_PLAYBOOKS,
  buildB2BDraftByStage,
  buildB2BEmailContactsCsv,
  buildB2BEmailListDelimited,
  buildB2BEmailListTxt,
  buildB2BHistoryCsv,
  buildCustomB2BCampaignPlaybook,
  buildGmailComposeUrl,
  buildMailtoUrl,
  buildPartnerFromB2BProspect,
  buildProspectDocumentId,
  buildSpanishFollowUp2B2BEmail,
  buildSpanishFollowUpB2BEmail,
  buildStandardSpanishB2BEmail,
  CHILE_NICHE_PRESETS,
  CHILE_REGION_PRESETS,
  computeB2BQueueCounts,
  deduplicateProspectBatch,
  ensureMandatoryB2BSignature,
  filterProspectsForEmailExport,
  isCorporateEmailDomain,
  isRealBusinessEmail,
  MANDATORY_B2B_SIGNATURE,
  mapNicheToPartnerCategory,
  parseBulkProspectText,
  partitionProspectsForDeletion,
  selectNextProspectAfterRemoval,
  sortB2BProspectsIntelligently,
} from './b2bProspection';
import type { B2BProspect } from '../types/domain';

test('isRealBusinessEmail accepts valid corporate emails and blocks invented/placeholder addresses', () => {
  assert.equal(isRealBusinessEmail('contacto@araucaniapropiedades.cl'), true);
  assert.equal(isRealBusinessEmail('  Ventas@LagosInmobiliaria.cl '), true);

  assert.equal(isRealBusinessEmail('info@example.cl'), false);
  assert.equal(isRealBusinessEmail('contacto@tuempresa.cl'), false);
  assert.equal(isRealBusinessEmail('noreply@corredora.cl'), false);
  assert.equal(isRealBusinessEmail('correo@dominio.cl'), false);
  assert.equal(isRealBusinessEmail('invalid-email'), false);
});

test('deduplicateProspectBatch filters previously contacted emails, intra-batch duplicates, and invalid entries', () => {
  const result = deduplicateProspectBatch(
    [
      {
        empresa: 'Propiedades Villarrica SpA',
        responsavel: 'Camila Soto',
        email: 'CAMILA@propiedadesvillarrica.cl',
        siteOuRede: 'https://propiedadesvillarrica.cl',
        fonteVerificada: 'https://propiedadesvillarrica.cl/contacto',
      },
      {
        empresa: 'Duplicada do Banco',
        responsavel: 'Pedro',
        email: 'existente@puconhome.cl',
        siteOuRede: 'https://puconhome.cl',
        fonteVerificada: 'https://puconhome.cl',
      },
      {
        empresa: 'Duplicada no Lote',
        responsavel: 'Camila',
        email: 'camila@propiedadesvillarrica.cl',
        siteOuRede: 'https://propiedadesvillarrica.cl',
        fonteVerificada: 'https://propiedadesvillarrica.cl',
      },
      {
        empresa: 'Inventada Sem Email Real',
        responsavel: 'Teste',
        email: 'info@example.cl',
        siteOuRede: 'https://example.cl',
        fonteVerificada: 'https://example.cl',
      },
      {
        empresa: 'Sem Fonte Verificada',
        responsavel: 'Ana',
        email: 'ana@realsite.cl',
        siteOuRede: 'javascript:alert(1)',
        fonteVerificada: '',
      },
    ],
    ['EXISTENTE@puconhome.cl'],
    { regiao: 'Villarrica, La Araucanía', nicho: 'Corredoras de Propiedades' },
    5,
  );

  assert.equal(result.accepted.length, 1);
  assert.equal(result.accepted[0].email, 'camila@propiedadesvillarrica.cl');
  assert.equal(result.discardedDuplicates, 2);
  assert.equal(result.discardedInvalid, 2);
});

test('buildStandardSpanishB2BEmail and ensureMandatoryB2BSignature preserve required D&M Integra Chile content and signature', () => {
  const draft = buildStandardSpanishB2BEmail({
    empresa: 'Patagonia Sur Propiedades',
    responsavel: 'Rodrigo Fuentes',
    regiao: 'Puerto Varas, Los Lagos',
    nicho: 'Corredoras de Propiedades',
  });

  assert.match(draft.subject, /Patagonia Sur Propiedades/);
  assert.match(draft.body, /Estimado\/a Rodrigo Fuentes y equipo de Patagonia Sur Propiedades/);
  assert.match(draft.body, /SERMIG/);
  assert.match(draft.body, /LGPD/);
  assert.match(draft.body, /19\.628/);
  assert.match(draft.body, /dmintegrachile\.vercel\.app\/parceiros/);
  assert.match(draft.body, /dmintegrachile\.vercel\.app\/seja-parceiro/);
  assert.ok(draft.body.endsWith(MANDATORY_B2B_SIGNATURE));

  const aiBodyWithAltSignoff = 'Estimado equipo,\n\nPropuesta personalizada.\n\nSaludos cordiales,\nAlguien';
  const enforced = ensureMandatoryB2BSignature(aiBodyWithAltSignoff);
  assert.ok(enforced.endsWith(MANDATORY_B2B_SIGNATURE));
  assert.doesNotMatch(enforced, /Saludos cordiales/);
});

test('mapNicheToPartnerCategory, buildProspectDocumentId, buildPartnerFromB2BProspect, and queue counts work deterministically', () => {
  assert.equal(mapNicheToPartnerCategory('Corredoras de Propiedades'), 'Imobiliária');
  assert.equal(mapNicheToPartnerCategory('Contabilidad SpA'), 'Contabilidade / Abertura Empresa');
  assert.equal(mapNicheToPartnerCategory('Seguros de Salud'), 'Seguradora / Saúde');

  const docId = buildProspectDocumentId('Contacto@Andes-Real.cl');
  assert.match(docId, /^[a-zA-Z0-9_-]+$/);
  assert.equal(docId, buildProspectDocumentId('contacto@andes-real.cl'));

  const partner = buildPartnerFromB2BProspect(
    {
      id: docId,
      empresa: 'Andes Real Propiedades',
      responsavel: 'Marcela Díaz',
      regiao: 'Pucón, La Araucanía',
      nicho: 'Corredoras de Propiedades',
      email: 'contacto@andes-real.cl',
      siteOuRede: 'https://andes-real.cl',
      fonteVerificada: 'https://andes-real.cl/contacto',
      status: 'Enviado',
      enviadoEm: '2026-12-01T12:00:00Z',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T12:00:00Z',
    },
    'part_123',
  );
  assert.equal(partner.id, 'part_123');
  assert.equal(partner.categoria, 'Imobiliária');
  assert.equal(partner.pais, 'Chile');
  assert.equal(partner.statusHomologacao, 'Em Análise');
  assert.equal(partner.recomendadoAosClientes, false);

  const counts = computeB2BQueueCounts([
    { status: 'Pendente' },
    { status: 'Rascunho Pronto' },
    { status: 'Enviado' },
    { status: 'Respondeu', partnerIdConvertido: 'part_123' },
    { status: 'Pulado' },
  ]);
  assert.deepEqual(counts, {
    total: 5,
    Pendente: 1,
    'Rascunho Pronto': 1,
    Enviado: 1,
    Respondeu: 1,
    Pulado: 1,
    convertidos: 1,
  });
});

test('follow-up Spanish draft, Gmail/mailto links, bulk paste parser, and CSV export work securely', () => {
  const followUp = buildSpanishFollowUpB2BEmail({
    empresa: 'Sur Propiedades SpA',
    responsavel: 'Carolina Vega',
    regiao: 'Valdivia',
    nicho: 'Corredoras de Propiedades',
  });
  assert.match(followUp.subject, /Seguimiento/);
  assert.match(followUp.body, /Estimado\/a Carolina Vega,/);
  assert.ok(followUp.body.endsWith(MANDATORY_B2B_SIGNATURE));

  const gmailUrl = buildGmailComposeUrl({
    to: 'contacto@surpropiedades.cl',
    cc: 'copia@dmintegrachile.com',
    subject: 'Alianza B2B',
    body: 'Hola equipo',
  });
  assert.ok(gmailUrl.startsWith('https://mail.google.com/mail/?'));
  assert.match(gmailUrl, /view=cm/);
  assert.match(gmailUrl, /to=contacto%40surpropiedades\.cl/);

  const mailtoUrl = buildMailtoUrl({
    to: 'contacto@surpropiedades.cl',
    subject: 'Alianza B2B',
    body: 'Hola',
  });
  assert.ok(mailtoUrl.startsWith('mailto:contacto%40surpropiedades.cl?'));

  const parsed = parseBulkProspectText(
    [
      'Empresa;Email;Regiao;Site',
      'Lago Propiedades;ventas@lagopropiedades.cl;Villarrica;https://lagopropiedades.cl',
      'contacto@andessur.cl',
      'Duplicada;existente@duplicada.cl;Temuco',
    ].join('\n'),
    { regiao: 'Pucón', nicho: 'Corredoras de Propiedades' },
    ['existente@duplicada.cl'],
  );
  assert.equal(parsed.accepted.length, 2);
  assert.equal(parsed.discardedDuplicates, 1);
  assert.equal(parsed.accepted[0].empresa, 'Lago Propiedades');
  assert.equal(parsed.accepted[1].empresa, 'Andessur');

  const csv = buildB2BHistoryCsv([
    {
      id: 'b2b_1',
      empresa: '=HYPERLINK("http://evil")',
      responsavel: 'Ana',
      regiao: 'Temuco',
      nicho: 'Imobiliária',
      email: 'ana@real.cl',
      siteOuRede: 'https://real.cl',
      fonteVerificada: 'https://real.cl',
      status: 'Respondeu',
      transportUsado: 'gmail_web',
      notasInternas: '+56 9 1234 5678',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T12:00:00Z',
    },
  ]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /"'=HYPERLINK/);
  assert.match(csv, /"'\+56 9 1234 5678"/);
});

test('cadence stage drafts and playbooks always include mandatory signature and valid Chile steps', () => {
  assert.ok(B2B_CAMPAIGN_PLAYBOOKS.length >= 4);
  for (const playbook of B2B_CAMPAIGN_PLAYBOOKS) {
    assert.ok(playbook.etapas.length >= 2);
  }

  const baseInput = {
    empresa: 'Austral Relocation SpA',
    responsavel: 'Ignacio Muñoz',
    regiao: 'Puerto Varas, Los Lagos',
    nicho: 'Corredoras de Propiedades',
  };

  const stageInitial = buildB2BDraftByStage({ ...baseInput, stage: 'initial' });
  const stageF1 = buildB2BDraftByStage({ ...baseInput, stage: 'followup_1' });
  const stageF2 = buildB2BDraftByStage({ ...baseInput, stage: 'followup_2' });
  const directF2 = buildSpanishFollowUp2B2BEmail(baseInput);

  assert.deepEqual(stageF2, directF2);
  assert.match(stageF2.subject, /Cierre de consulta/);
  assert.match(stageF2.body, /dmintegrachile\.vercel\.app\/seja-parceiro/);
  assert.ok(stageInitial.body.endsWith(MANDATORY_B2B_SIGNATURE));
  assert.ok(stageF1.body.endsWith(MANDATORY_B2B_SIGNATURE));
  assert.ok(stageF2.body.endsWith(MANDATORY_B2B_SIGNATURE));
});

test('analyzeB2BProspect and sortB2BProspectsIntelligently prioritize replies, due follow-ups, and corporate leads', () => {
  assert.equal(isCorporateEmailDomain('gerencia@australhome.cl'), true);
  assert.equal(isCorporateEmailDomain('corredor@gmail.com'), false);
  assert.equal(isCorporateEmailDomain('ventas@hotmail.cl'), false);

  const nowMs = Date.parse('2026-12-10T12:00:00Z');
  const makeProspect = (overrides: Partial<B2BProspect>): B2BProspect => ({
    id: overrides.id || 'p1',
    empresa: overrides.empresa || 'Empresa Chile SpA',
    responsavel: overrides.responsavel ?? 'Equipo Directivo',
    regiao: overrides.regiao || 'Santiago, Región Metropolitana',
    nicho: overrides.nicho || 'Corredoras de Propiedades',
    email: overrides.email || 'contacto@empresachile.cl',
    siteOuRede: overrides.siteOuRede ?? 'https://empresachile.cl',
    fonteVerificada: overrides.fonteVerificada ?? 'https://empresachile.cl/contacto',
    status: overrides.status || 'Pendente',
    createdAt: overrides.createdAt || '2026-12-01T10:00:00Z',
    updatedAt: overrides.updatedAt || '2026-12-01T10:00:00Z',
    ...overrides,
  });

  const replied = makeProspect({
    id: 'p_replied',
    empresa: 'Zeta Respondeu',
    email: 'hola@zeta.cl',
    status: 'Respondeu',
    enviadoEm: '2026-12-02T10:00:00Z',
  });
  const dueFollowUp1 = makeProspect({
    id: 'p_due1',
    empresa: 'Beta FollowUp',
    email: 'contacto@beta.cl',
    status: 'Enviado',
    enviadoEm: '2026-12-03T10:00:00Z',
    followUpCount: 0,
  });
  const dueFollowUp2 = makeProspect({
    id: 'p_due2',
    empresa: 'Gamma FollowUp 2',
    email: 'contacto@gamma.cl',
    status: 'Enviado',
    enviadoEm: '2026-12-01T10:00:00Z',
    followUpCount: 1,
  });
  const highAffinity = makeProspect({
    id: 'p_high',
    empresa: 'Andes Legal SpA',
    responsavel: 'Valentina Pérez',
    email: 'vperez@andeslegal.cl',
    status: 'Pendente',
  });
  const webmailPending = makeProspect({
    id: 'p_webmail',
    empresa: 'Corredora Local',
    responsavel: 'Equipo Directivo',
    email: 'corredoralocal@gmail.com',
    siteOuRede: '',
    fonteVerificada: '',
    status: 'Pendente',
  });

  const intelReplied = analyzeB2BProspect(replied, nowMs, 4);
  assert.equal(intelReplied.priority, 'quente');
  assert.equal(intelReplied.followUpDue, false);

  const intelDue1 = analyzeB2BProspect(dueFollowUp1, nowMs, 4);
  assert.equal(intelDue1.priority, 'followup_vencido');
  assert.equal(intelDue1.followUpDue, true);
  assert.equal(intelDue1.daysSinceSent, 7);
  assert.equal(intelDue1.suggestedStage, 'followup_1');

  const intelDue2 = analyzeB2BProspect(dueFollowUp2, nowMs, 4);
  assert.equal(intelDue2.followUpDue, true);
  assert.equal(intelDue2.suggestedStage, 'followup_2');

  const intelHigh = analyzeB2BProspect(highAffinity, nowMs, 4);
  assert.equal(intelHigh.priority, 'alta');
  assert.equal(intelHigh.isCorporateDomain, true);
  assert.equal(intelHigh.hasNamedContact, true);

  const sortedSmart = sortB2BProspectsIntelligently(
    [webmailPending, highAffinity, dueFollowUp1, replied],
    'inteligente',
    nowMs,
    4,
  );
  assert.deepEqual(
    sortedSmart.map((p) => p.id),
    ['p_replied', 'p_due1', 'p_high', 'p_webmail'],
  );

  const sortedFollowUp = sortB2BProspectsIntelligently(
    [highAffinity, dueFollowUp1, dueFollowUp2],
    'followup',
    nowMs,
    4,
  );
  assert.deepEqual(
    sortedFollowUp.map((p) => p.id),
    ['p_due2', 'p_due1', 'p_high'],
  );
});

test('filterProspectsForEmailExport and multi-format email exporters deduplicate and sanitize securely', () => {
  const nowMs = Date.parse('2026-12-10T12:00:00Z');
  const prospects: B2BProspect[] = [
    {
      id: '1',
      empresa: 'Lagos Propiedades',
      responsavel: 'Diego Rojas',
      regiao: 'Puerto Varas, Los Lagos',
      nicho: 'Corredoras de Propiedades',
      email: 'Diego@lagospropiedades.cl',
      siteOuRede: 'https://lagospropiedades.cl',
      fonteVerificada: 'https://lagospropiedades.cl',
      status: 'Pendente',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    },
    {
      id: '2',
      empresa: 'Duplicada Case',
      responsavel: 'Diego Rojas',
      regiao: 'Puerto Varas, Los Lagos',
      nicho: 'Corredoras de Propiedades',
      email: 'diego@lagospropiedades.cl',
      siteOuRede: 'https://lagospropiedades.cl',
      fonteVerificada: 'https://lagospropiedades.cl',
      status: 'Pendente',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    },
    {
      id: '3',
      empresa: '=SUM(A1:A2)',
      responsavel: 'Paula',
      regiao: 'Santiago, Región Metropolitana',
      nicho: 'Contabilidade / SpA',
      email: 'paula@gmail.com',
      siteOuRede: '',
      fonteVerificada: '',
      status: 'Enviado',
      enviadoEm: '2026-12-01T10:00:00Z',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    },
    {
      id: '4',
      empresa: 'Andes Contadores',
      responsavel: 'Sofía Castro',
      regiao: 'Santiago, Región Metropolitana',
      nicho: 'Contabilidade / SpA',
      email: 'sofia@andescontadores.cl',
      siteOuRede: 'https://andescontadores.cl',
      fonteVerificada: 'https://andescontadores.cl',
      status: 'Enviado',
      enviadoEm: '2026-12-02T10:00:00Z',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-02T10:00:00Z',
    },
  ];

  const allUnique = filterProspectsForEmailExport(prospects, { scope: 'todos', nowMs });
  assert.equal(allUnique.length, 3);
  assert.deepEqual(
    allUnique.map((p) => p.email),
    ['diego@lagospropiedades.cl', 'paula@gmail.com', 'sofia@andescontadores.cl'],
  );

  const corpOnly = filterProspectsForEmailExport(prospects, {
    scope: 'todos',
    corporateOnly: true,
    nowMs,
  });
  assert.deepEqual(
    corpOnly.map((p) => p.email),
    ['diego@lagospropiedades.cl', 'sofia@andescontadores.cl'],
  );

  const dueOnly = filterProspectsForEmailExport(prospects, {
    scope: 'followup_vencido',
    regiao: 'Santiago, Región Metropolitana',
    corporateOnly: true,
    nowMs,
    followUpAfterDays: 4,
  });
  assert.deepEqual(
    dueOnly.map((p) => p.email),
    ['sofia@andescontadores.cl'],
  );

  assert.equal(
    buildB2BEmailListTxt(allUnique),
    'diego@lagospropiedades.cl\npaula@gmail.com\nsofia@andescontadores.cl',
  );
  assert.equal(
    buildB2BEmailListDelimited(corpOnly, ', '),
    'diego@lagospropiedades.cl, sofia@andescontadores.cl',
  );
  assert.equal(
    buildB2BEmailListDelimited(corpOnly, '; '),
    'diego@lagospropiedades.cl; sofia@andescontadores.cl',
  );

  const contactsCsv = buildB2BEmailContactsCsv(allUnique);
  assert.ok(contactsCsv.startsWith('\uFEFF'));
  assert.match(contactsCsv, /"'=SUM\(A1:A2\)"/);
  assert.match(contactsCsv, /"Corporativo"/);
  assert.match(contactsCsv, /"Webmail"/);
});

test('expanded Chile presets and buildCustomB2BCampaignPlaybook generate capped multi-region campaigns', () => {
  assert.ok(CHILE_REGION_PRESETS.length >= 12);
  assert.ok(CHILE_NICHE_PRESETS.length >= 11);
  assert.ok(B2B_CAMPAIGN_PLAYBOOKS.length >= 6);

  const custom = buildCustomB2BCampaignPlaybook({
    regions: ['Santiago', 'Viña del Mar', 'Santiago', 'Concepción', 'Antofagasta'],
    niches: ['Corredoras de Propiedades', 'Contabilidad', 'Estudios Jurídicos', 'RR.HH.'],
    perStepQuantity: 30,
  });

  // Deduplicates regions & caps steps at 12 and per-step quantity at 25
  assert.equal(custom.etapas.length, 12);
  assert.equal(custom.etapas[0].quantidade, 25);
  assert.equal(custom.etapas[0].regiao, 'Santiago');
  assert.equal(custom.etapas[0].nicho, 'Corredoras de Propiedades');
});

test('selectNextProspectAfterRemoval advances smoothly in visible queue and partitionProspectsForDeletion splits cleanly', () => {
  const makeProspect = (id: string, status: B2BProspect['status'] = 'Pendente'): B2BProspect => ({
    id,
    empresa: `Empresa ${id}`,
    responsavel: 'Equipo',
    regiao: 'Santiago',
    nicho: 'Corredoras de Propiedades',
    email: `${id}@empresa.cl`,
    siteOuRede: 'https://empresa.cl',
    fonteVerificada: 'https://empresa.cl',
    status,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  });

  const p1 = makeProspect('p1', 'Enviado');
  const p2 = makeProspect('p2', 'Pendente');
  const p3 = makeProspect('p3', 'Pendente');
  const p4 = makeProspect('p4', 'Pendente');
  const all = [p1, p2, p3, p4];
  const visible = [p2, p3, p4];

  // Deleting active item selects next item in visible queue
  assert.equal(
    selectNextProspectAfterRemoval({
      allProspects: all,
      visibleQueue: visible,
      currentSelectedId: 'p2',
      removedIds: ['p2'],
    }),
    'p3',
  );

  // Deleting last item in visible queue falls back to previous visible item
  assert.equal(
    selectNextProspectAfterRemoval({
      allProspects: all,
      visibleQueue: visible,
      currentSelectedId: 'p4',
      removedIds: ['p4'],
    }),
    'p3',
  );

  // Deleting non-active item preserves current selection
  assert.equal(
    selectNextProspectAfterRemoval({
      allProspects: all,
      visibleQueue: visible,
      currentSelectedId: 'p2',
      removedIds: ['p3'],
    }),
    'p2',
  );

  // Deleting all visible items falls back to remaining non-visible item
  assert.equal(
    selectNextProspectAfterRemoval({
      allProspects: all,
      visibleQueue: visible,
      currentSelectedId: 'p2',
      removedIds: ['p2', 'p3', 'p4'],
    }),
    'p1',
  );

  const part = partitionProspectsForDeletion(all, ['p2', 'p4']);
  assert.deepEqual(
    part.toDelete.map((p) => p.id),
    ['p2', 'p4'],
  );
  assert.deepEqual(
    part.remaining.map((p) => p.id),
    ['p1', 'p3'],
  );
});


