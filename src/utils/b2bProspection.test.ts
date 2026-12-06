import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildB2BHistoryCsv,
  buildGmailComposeUrl,
  buildMailtoUrl,
  buildPartnerFromB2BProspect,
  buildProspectDocumentId,
  buildSpanishFollowUpB2BEmail,
  buildStandardSpanishB2BEmail,
  computeB2BQueueCounts,
  deduplicateProspectBatch,
  ensureMandatoryB2BSignature,
  isRealBusinessEmail,
  MANDATORY_B2B_SIGNATURE,
  mapNicheToPartnerCategory,
  parseBulkProspectText,
} from './b2bProspection';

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
