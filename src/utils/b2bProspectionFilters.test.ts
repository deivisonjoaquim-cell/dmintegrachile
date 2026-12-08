import assert from 'node:assert/strict';
import test from 'node:test';
import type { B2BProspect, B2BTrackingSummaryResponse } from '../types/domain';
import {
  buildB2BExecutiveSummary,
  buildProspectEngagementMap,
  filterB2BProspectsTable,
  normalizeB2BSector,
} from './b2bProspectionFilters';
import { buildB2BProspectionExecutivePdf } from './b2bProspectionPdf';

function makeProspect(overrides: Partial<B2BProspect>): B2BProspect {
  return {
    id: overrides.id || 'p1',
    empresa: overrides.empresa || 'Empresa Chile SpA',
    responsavel: overrides.responsavel || 'Camila Soto',
    regiao: overrides.regiao || 'Villarrica, La Araucanía',
    nicho: overrides.nicho || 'Corredoras de Propiedades',
    email: overrides.email || 'camila@empresachile.cl',
    siteOuRede: 'https://empresachile.cl',
    fonteVerificada: 'https://empresachile.cl',
    status: overrides.status || 'Pendente',
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

test('normalizeB2BSector maps Chilean niches into clear business sectors', () => {
  assert.equal(normalizeB2BSector('Corredoras de Propiedades'), 'Imobiliário & Relocation');
  assert.equal(normalizeB2BSector('Contabilidade / Abertura SpA'), 'Contabilidade & Empresas');
  assert.equal(normalizeB2BSector('Abogados Migratorios'), 'Jurídico & Migração');
  assert.equal(normalizeB2BSector('Seguros de Salud / Isapre'), 'Seguros & Saúde');
  assert.equal(normalizeB2BSector('Consultoras de RR.HH. y Talento'), 'Recrutamento & RH');
  assert.equal(normalizeB2BSector('Servicios Generales'), 'Outros Serviços');
});

test('buildProspectEngagementMap and filterB2BProspectsTable filter by engagement, open rate, and sector accurately', () => {
  const prospects: B2BProspect[] = [
    makeProspect({
      id: 'p_conv',
      empresa: 'Austral Propiedades',
      nicho: 'Corredoras de Propiedades',
      email: 'hola@austral.cl',
      status: 'Respondeu',
      partnerIdConvertido: 'part_1',
      enviadoEm: '2026-12-01T10:00:00Z',
    }),
    makeProspect({
      id: 'p_hot',
      empresa: 'Sur Contadores SpA',
      nicho: 'Contabilidad Tributaria SpA',
      email: 'contacto@surcontadores.cl',
      status: 'Enviado',
      enviadoEm: '2026-12-02T10:00:00Z',
    }),
    makeProspect({
      id: 'p_partial',
      empresa: 'Andes Legal',
      nicho: 'Estudio Jurídico',
      email: 'legal@andeslegal.cl',
      status: 'Enviado',
      enviadoEm: '2026-12-03T10:00:00Z',
    }),
    makeProspect({
      id: 'p_zero',
      empresa: 'Lagos Seguros',
      nicho: 'Seguros de Salud',
      email: 'ventas@lagosseguros.cl',
      status: 'Enviado',
      enviadoEm: '2026-12-04T10:00:00Z',
    }),
    makeProspect({
      id: 'p_new',
      empresa: 'Talento Sur RRHH',
      nicho: 'Reclutamiento y RR.HH.',
      email: 'info@talentosur.cl',
      status: 'Pendente',
    }),
  ];

  const trackingSummary: B2BTrackingSummaryResponse = {
    ok: true,
    totals: { sentCount: 6, uniqueOpens: 3, totalOpens: 5, openRatePct: 50 },
    campaigns: {},
    recentDeliveries: [
      {
        token: 'tok_conv_123456',
        campaignId: 'c1',
        campaignName: 'Campanha Sul',
        prospectId: 'p_conv',
        prospectName: 'Camila',
        prospectEmpresa: 'Austral Propiedades',
        to: 'hola@austral.cl',
        subject: 'Alianza',
        stepOrder: 1,
        stepTitle: 'Etapa 1',
        transport: 'smtp',
        sentAt: '2026-12-01T10:00:00Z',
        openCount: 2,
        lastOpenedAt: '2026-12-01T12:00:00Z',
        lastClientFamily: 'Gmail',
      },
      {
        token: 'tok_hot_123456',
        campaignId: 'c1',
        campaignName: 'Campanha Sul',
        prospectId: 'p_hot',
        prospectName: 'Diego',
        prospectEmpresa: 'Sur Contadores SpA',
        to: 'contacto@surcontadores.cl',
        subject: 'Alianza',
        stepOrder: 1,
        stepTitle: 'Etapa 1',
        transport: 'smtp',
        sentAt: '2026-12-02T10:00:00Z',
        openCount: 3,
        lastOpenedAt: '2026-12-02T15:00:00Z',
        lastClientFamily: 'Outlook',
      },
      // Partial open rate: 1 of 3 emails opened => 33.3% ('media')
      {
        token: 'tok_part_1_1234',
        campaignId: 'c1',
        campaignName: 'Campanha Sul',
        prospectId: 'p_partial',
        prospectName: 'Ana',
        prospectEmpresa: 'Andes Legal',
        to: 'legal@andeslegal.cl',
        subject: 'Etapa 1',
        stepOrder: 1,
        stepTitle: 'Etapa 1',
        transport: 'smtp',
        sentAt: '2026-12-03T10:00:00Z',
        openCount: 1,
        lastOpenedAt: '2026-12-03T11:00:00Z',
      },
      {
        token: 'tok_part_2_1234',
        campaignId: 'c1',
        campaignName: 'Campanha Sul',
        prospectId: 'p_partial',
        prospectName: 'Ana',
        prospectEmpresa: 'Andes Legal',
        to: 'legal@andeslegal.cl',
        subject: 'Etapa 2',
        stepOrder: 2,
        stepTitle: 'Etapa 2',
        transport: 'smtp',
        sentAt: '2026-12-05T10:00:00Z',
        openCount: 0,
      },
      {
        token: 'tok_part_3_1234',
        campaignId: 'c1',
        campaignName: 'Campanha Sul',
        prospectId: 'p_partial',
        prospectName: 'Ana',
        prospectEmpresa: 'Andes Legal',
        to: 'legal@andeslegal.cl',
        subject: 'Etapa 3',
        stepOrder: 3,
        stepTitle: 'Etapa 3',
        transport: 'smtp',
        sentAt: '2026-12-08T10:00:00Z',
        openCount: 0,
      },
      {
        token: 'tok_zero_123456',
        campaignId: 'c1',
        campaignName: 'Campanha Sul',
        prospectId: 'p_zero',
        prospectName: 'Luis',
        prospectEmpresa: 'Lagos Seguros',
        to: 'ventas@lagosseguros.cl',
        subject: 'Alianza',
        stepOrder: 1,
        stepTitle: 'Etapa 1',
        transport: 'smtp',
        sentAt: '2026-12-04T10:00:00Z',
        openCount: 0,
      },
    ],
  };

  const map = buildProspectEngagementMap(prospects, trackingSummary);

  assert.equal(map.get('p_conv')?.engagementStatus, 'convertido');
  assert.equal(map.get('p_hot')?.engagementStatus, 'alto_engajamento');
  assert.equal(map.get('p_hot')?.openRateBand, 'alta');
  assert.equal(map.get('p_partial')?.engagementStatus, 'abriu_email');
  assert.equal(map.get('p_partial')?.openRateBand, 'media');
  assert.equal(map.get('p_zero')?.engagementStatus, 'sem_abertura');
  assert.equal(map.get('p_zero')?.openRateBand, 'zero');
  assert.equal(map.get('p_new')?.engagementStatus, 'nao_enviado');
  assert.equal(map.get('p_new')?.openRateBand, 'sem_envio');

  assert.deepEqual(
    filterB2BProspectsTable(prospects, map, { engagement: 'alto_engajamento' }).map((p) => p.id),
    ['p_hot'],
  );
  assert.deepEqual(
    filterB2BProspectsTable(prospects, map, { openRateBand: 'alta' }).map((p) => p.id),
    ['p_conv', 'p_hot'],
  );
  assert.deepEqual(
    filterB2BProspectsTable(prospects, map, { openRateBand: 'media' }).map((p) => p.id),
    ['p_partial'],
  );
  assert.deepEqual(
    filterB2BProspectsTable(prospects, map, { sector: 'Contabilidade & Empresas' }).map((p) => p.id),
    ['p_hot'],
  );
  assert.deepEqual(
    filterB2BProspectsTable(prospects, map, {
      sector: 'Imobiliário & Relocation',
      openRateBand: 'alta',
    }).map((p) => p.id),
    ['p_conv'],
  );
});

test('buildB2BExecutiveSummary and buildB2BProspectionExecutivePdf produce multi-page executive PDF with pagination', () => {
  const manyProspects: B2BProspect[] = Array.from({ length: 28 }, (_, i) =>
    makeProspect({
      id: `p_${i + 1}`,
      empresa: `Corredora Patagonia ${i + 1} SpA`,
      responsavel: `Contato ${i + 1}`,
      email: `contato${i + 1}@patagonia${i + 1}.cl`,
      nicho: i % 2 === 0 ? 'Corredoras de Propiedades' : 'Contabilidad SpA',
      regiao: i % 3 === 0 ? 'Puerto Varas, Los Lagos' : 'Villarrica, La Araucanía',
      status: i < 4 ? 'Respondeu' : i < 20 ? 'Enviado' : 'Pendente',
      enviadoEm: i < 20 ? '2026-12-03T10:00:00Z' : undefined,
      openCount: i < 10 ? 2 : 0,
    }),
  );

  const map = buildProspectEngagementMap(manyProspects, null);
  const criteria = { sector: 'Todos', openRateBand: 'Todas' as const };
  const summary = buildB2BExecutiveSummary(manyProspects, map, criteria);

  assert.equal(summary.totalProspects, 28);
  assert.equal(summary.dispatchedProspects, 20);
  assert.equal(summary.openedProspects, 10);
  assert.equal(summary.avgOpenRatePct, 50);
  assert.equal(summary.repliedCount, 4);
  assert.equal(summary.openedWithoutReplyCount, 6);
  assert.equal(summary.bySector.length, 2);

  const { doc, filename } = buildB2BProspectionExecutivePdf({
    prospects: manyProspects,
    engagementMap: map,
    criteria: { sector: 'Imobiliário & Relocation', engagement: 'alto_engajamento' },
    generatedBy: 'Deivison Joaquim',
    generatedAt: new Date('2026-12-08T14:30:00Z'),
  });

  assert.equal(filename, 'prospeccao-b2b-executivo-2026-12-08.pdf');
  // Page 1 = Executive Summary, Pages 2-3 = 28 landscape rows paginated cleanly
  assert.ok(doc.getNumberOfPages() >= 3);
  const pdfBytes = doc.output('arraybuffer');
  assert.ok(pdfBytes.byteLength > 2000);
});
