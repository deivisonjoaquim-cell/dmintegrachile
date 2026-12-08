import { jsPDF } from 'jspdf';
import type { B2BProspect } from '../types/domain';
import {
  buildB2BExecutiveSummary,
  type B2BExecutiveSummary,
  type B2BProspectEngagementMetrics,
  type B2BTableFilterCriteria,
} from './b2bProspectionFilters';

export interface B2BExecutivePdfInput {
  prospects: B2BProspect[];
  engagementMap: Map<string, B2BProspectEngagementMetrics>;
  criteria?: B2BTableFilterCriteria;
  generatedBy?: string;
  selectionOnly?: boolean;
  generatedAt?: Date;
}

const NAVY: [number, number, number] = [11, 31, 51];
const NAVY_SOFT: [number, number, number] = [22, 50, 79];
const GOLD: [number, number, number] = [201, 168, 106];
const GOLD_DARK: [number, number, number] = [140, 109, 20];
const EMERALD: [number, number, number] = [20, 107, 67];
const VIOLET: [number, number, number] = [109, 40, 217];
const AMBER: [number, number, number] = [180, 118, 22];
const SLATE_BG: [number, number, number] = [248, 250, 252];
const BORDER: [number, number, number] = [226, 232, 240];
const INK: [number, number, number] = [15, 23, 42];
const MUTED: [number, number, number] = [100, 116, 139];
const WHITE: [number, number, number] = [255, 255, 255];

/**
 * Normaliza strings para WinAnsi (Helvetica nativa no jsPDF), preservando
 * acentuação PT-BR / ES-CL e evitando glifos quebrados.
 */
function safePdfText(value: unknown, fallback = '-'): string {
  if (value === null || value === undefined) return fallback;
  const clean = String(value)
    .replace(/\u2014/g, '-')
    .replace(/\u2013/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/\u00B7/g, ' | ')
    .replace(/\u2192/g, '->')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.length > 0 ? clean : fallback;
}

function truncateText(text: string, maxLen: number): string {
  const s = safePdfText(text, '');
  if (s.length <= maxLen) return s;
  return `${s.slice(0, Math.max(1, maxLen - 3)).trim()}...`;
}

function formatDatePt(date: Date): string {
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatShortIsoDate(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  });
}

function drawPageHeader(
  doc: jsPDF,
  pageW: number,
  title: string,
  subtitle: string,
  metaRight: string,
): number {
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, 24, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, 24, pageW, 1.4, 'F');

  doc.setTextColor(...GOLD);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('D&M INTEGRA CHILE  |  PROSPECÇÃO B2B & REDE DE ALIADOS', 14, 9.5);

  doc.setTextColor(...WHITE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(safePdfText(title), 14, 17.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(safePdfText(subtitle), 14, 22);

  doc.setTextColor(226, 232, 240);
  doc.setFontSize(8);
  doc.text(safePdfText(metaRight), pageW - 14, 16, { align: 'right' });

  return 31;
}

function drawFooters(doc: jsPDF, pageW: number, pageH: number, generatedLabel: string): void {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.line(14, pageH - 11, pageW - 14, pageH - 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(
      safePdfText(`D&M Integra Chile - Relatório Executivo de Prospecção B2B | Gerado em ${generatedLabel}`),
      14,
      pageH - 6.5,
    );
    doc.setFont('helvetica', 'bold');
    doc.text(`Página ${i} de ${totalPages}`, pageW - 14, pageH - 6.5, { align: 'right' });
  }
}

function drawExecutiveSummaryPage(
  doc: jsPDF,
  summary: B2BExecutiveSummary,
  pageW: number,
  generatedLabel: string,
  generatedBy: string,
  selectionOnly: boolean,
): void {
  let y = drawPageHeader(
    doc,
    pageW,
    'Sumário Executivo de Prospecção B2B',
    selectionOnly
      ? 'Recorte em lote de empresas selecionadas manualmente na tabela B2B'
      : 'Análise consolidada da base B2B filtrada — Engajamento, Abertura e Setores',
    `Responsável: ${generatedBy}`,
  );

  // Active Filters Strip
  const filterText =
    summary.activeFilterLabels.length > 0
      ? `Filtros aplicados: ${summary.activeFilterLabels.join('  |  ')}`
      : 'Filtros aplicados: Base completa (sem filtros restritivos)';
  doc.setFillColor(...SLATE_BG);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, y, pageW - 28, 9.5, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...INK);
  doc.text(truncateText(filterText, 165), 17.5, y + 6);
  y += 14;

  // 4 Executive KPI Cards
  const gap = 4.5;
  const cardW = (pageW - 28 - gap * 3) / 4;
  const cardH = 24;
  const kpis: Array<{
    label: string;
    value: string;
    sub: string;
    accent: [number, number, number];
  }> = [
    {
      label: 'EMPRESAS NO RECORTE',
      value: String(summary.totalProspects),
      sub: `${summary.corporateDomainsCount} corporativos (${summary.corporateDomainsPct.toFixed(1)}%)`,
      accent: NAVY,
    },
    {
      label: 'TAXA MÉDIA DE ABERTURA',
      value: `${summary.avgOpenRatePct.toFixed(1)}%`,
      sub: `${summary.openedProspects} aberto(s) de ${summary.dispatchedProspects} enviado(s)`,
      accent: EMERALD,
    },
    {
      label: 'TAXA DE RESPOSTA',
      value: `${summary.responseRatePct.toFixed(1)}%`,
      sub: `${summary.repliedCount} resposta(s) | ${summary.totalOpensCount} leituras totais`,
      accent: VIOLET,
    },
    {
      label: 'PARCEIROS CONVERTIDOS',
      value: String(summary.convertedCount),
      sub: `${summary.openedWithoutReplyCount} aberto(s) prontos p/ follow-up`,
      accent: GOLD_DARK,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = 14 + idx * (cardW + gap);
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, cardW, cardH, 1.8, 1.8, 'FD');

    doc.setFillColor(...kpi.accent);
    doc.rect(x, y, cardW, 1.4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...MUTED);
    doc.text(safePdfText(kpi.label), x + 4, y + 6.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(...kpi.accent);
    doc.text(safePdfText(kpi.value), x + 4, y + 15.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(truncateText(kpi.sub, 38), x + 4, y + 21);
  });

  y += cardH + 8;

  // 2-Column Analytical Breakdown
  const leftX = 14;
  const leftW = 148;
  const rightX = leftX + leftW + 8;
  const rightW = pageW - 14 - rightX;

  // Left: Desempenho por Setor de Atuação
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text('Desempenho por Setor de Atuação', leftX, y);

  let ly = y + 4;
  doc.setFillColor(...NAVY_SOFT);
  doc.rect(leftX, ly, leftW, 7, 'F');
  doc.setTextColor(...WHITE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('Setor', leftX + 3, ly + 4.8);
  doc.text('Total', leftX + 74, ly + 4.8, { align: 'right' });
  doc.text('Enviados', leftX + 93, ly + 4.8, { align: 'right' });
  doc.text('Abertura', leftX + 118, ly + 4.8, { align: 'right' });
  doc.text('Respostas', leftX + leftW - 3, ly + 4.8, { align: 'right' });
  ly += 7;

  const sectorRows = summary.bySector.slice(0, 8);
  if (sectorRows.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text('Sem dados de setor para o recorte atual.', leftX + 3, ly + 6);
    ly += 10;
  } else {
    sectorRows.forEach((row, idx) => {
      const rowH = 8.2;
      if (idx % 2 === 1) {
        doc.setFillColor(...SLATE_BG);
        doc.rect(leftX, ly, leftW, rowH, 'F');
      }
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.2);
      doc.line(leftX, ly + rowH, leftX + leftW, ly + rowH);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...INK);
      doc.text(truncateText(row.sector, 34), leftX + 3, ly + 5.2);

      doc.setFont('helvetica', 'normal');
      doc.text(String(row.total), leftX + 74, ly + 5.2, { align: 'right' });
      doc.text(String(row.dispatched), leftX + 93, ly + 5.2, { align: 'right' });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...(row.openRatePct >= 50 ? EMERALD : row.openRatePct > 0 ? AMBER : MUTED));
      doc.text(`${row.openRatePct.toFixed(1)}%`, leftX + 118, ly + 5.2, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...INK);
      doc.text(
        `${row.replied}${row.converted > 0 ? ` (${row.converted} conv.)` : ''}`,
        leftX + leftW - 3,
        ly + 5.2,
        { align: 'right' },
      );

      ly += rowH;
    });
  }

  // Right: Distribuição por Engajamento
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text('Status de Engajamento', rightX, y);

  let ry = y + 5.5;
  summary.byEngagement.forEach((row) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...INK);
    doc.text(truncateText(row.label, 34), rightX, ry);

    doc.setFont('helvetica', 'bold');
    doc.text(
      `${row.count} (${row.sharePct.toFixed(1)}%)`,
      rightX + rightW,
      ry,
      { align: 'right' },
    );

    const barY = ry + 1.8;
    doc.setFillColor(236, 241, 247);
    doc.roundedRect(rightX, barY, rightW, 2.4, 0.8, 0.8, 'F');
    const barW = Math.max(0, Math.min(rightW, (row.sharePct / 100) * rightW));
    if (barW > 0.5) {
      const barColor: [number, number, number] =
        row.status === 'convertido' || row.status === 'alto_engajamento'
          ? EMERALD
          : row.status === 'respondeu'
            ? VIOLET
            : row.status === 'abriu_email'
              ? GOLD_DARK
              : NAVY_SOFT;
      doc.setFillColor(...barColor);
      doc.roundedRect(rightX, barY, barW, 2.4, 0.8, 0.8, 'F');
    }
    ry += 9.2;
  });

  // Top Regions compact strip under engagement
  if (summary.topRegions.length > 0) {
    ry += 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...NAVY);
    doc.text('Principais Regiões no Recorte', rightX, ry);
    ry += 4.5;
    const regionLine = summary.topRegions
      .map((r) => `${r.region} (${r.count})`)
      .join('  |  ');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...MUTED);
    const wrappedRegions = doc.splitTextToSize(safePdfText(regionLine), rightW);
    doc.text(wrappedRegions.slice(0, 3), rightX, ry);
  }

  // Bottom Highlights / Actionable Recommendations Box
  const boxY = Math.max(ly, ry) + 9;
  const maxBoxY = 166;
  const finalBoxY = Math.min(boxY, maxBoxY);
  const boxH = Math.max(24, 193 - finalBoxY);

  doc.setFillColor(...SLATE_BG);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.35);
  doc.roundedRect(14, finalBoxY, pageW - 28, boxH, 1.8, 1.8, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...NAVY);
  doc.text('Destaques Executivos & Próximos Passos', 18, finalBoxY + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...INK);
  let hy = finalBoxY + 12;
  summary.highlights.slice(0, 4).forEach((item) => {
    const lines = doc.splitTextToSize(`- ${safePdfText(item)}`, pageW - 38);
    doc.text(lines.slice(0, 2), 18, hy);
    hy += lines.slice(0, 2).length * 4.2 + 1;
  });

  // Keep timestamp parameter referenced cleanly (also used in footers)
  void generatedLabel;
}

function drawDetailTablePages(
  doc: jsPDF,
  prospects: B2BProspect[],
  engagementMap: Map<string, B2BProspectEngagementMetrics>,
  pageW: number,
  pageH: number,
  generatedBy: string,
): void {
  const columns = [
    { label: '#', x: 14, w: 9, align: 'left' as const },
    { label: 'Empresa / Contato', x: 23, w: 56, align: 'left' as const },
    { label: 'E-mail Comercial', x: 79, w: 54, align: 'left' as const },
    { label: 'Setor / Região', x: 133, w: 46, align: 'left' as const },
    { label: 'Status', x: 179, w: 26, align: 'left' as const },
    { label: 'Engajamento', x: 205, w: 38, align: 'left' as const },
    { label: 'Abertura', x: 243, w: 22, align: 'right' as const },
    { label: 'Últ. Envio', x: 265, w: 18, align: 'right' as const },
  ];

  const drawTableHeader = (startY: number): number => {
    doc.setFillColor(...NAVY_SOFT);
    doc.rect(14, startY, pageW - 28, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...WHITE);
    for (const col of columns) {
      const tx = col.align === 'right' ? col.x + col.w - 1.5 : col.x + 1.5;
      doc.text(safePdfText(col.label), tx, startY + 5, { align: col.align });
    }
    return startY + 7.5;
  };

  doc.addPage('a4', 'landscape');
  let y = drawPageHeader(
    doc,
    pageW,
    `Listagem Detalhada de Prospecção B2B (${prospects.length} empresas)`,
    'Exportação em lote com status, engajamento, taxa de abertura e setor de atuação',
    `Responsável: ${generatedBy}`,
  );
  y = drawTableHeader(y);

  const rowH = 10.5;
  const maxY = pageH - 16;

  if (prospects.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text('Nenhuma empresa encontrada para os filtros selecionados.', 16, y + 10);
    return;
  }

  prospects.forEach((p, idx) => {
    if (y + rowH > maxY) {
      doc.addPage('a4', 'landscape');
      y = drawPageHeader(
        doc,
        pageW,
        `Listagem Detalhada de Prospecção B2B (continuação)`,
        `Exibindo empresas ${idx + 1} a ${prospects.length} do recorte filtrado`,
        `Responsável: ${generatedBy}`,
      );
      y = drawTableHeader(y);
    }

    const m = engagementMap.get(p.id);
    if (idx % 2 === 1) {
      doc.setFillColor(...SLATE_BG);
      doc.rect(14, y, pageW - 28, rowH, 'F');
    }
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.2);
    doc.line(14, y + rowH, pageW - 14, y + rowH);

    // #
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(String(idx + 1), columns[0].x + 1.5, y + 4.8);

    // Empresa / Responsável
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...INK);
    doc.text(truncateText(p.empresa, 31), columns[1].x + 1.5, y + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...MUTED);
    doc.text(truncateText(p.responsavel || 'Equipo Directivo', 34), columns[1].x + 1.5, y + 8.6);

    // E-mail
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...INK);
    doc.text(truncateText(p.email, 32), columns[2].x + 1.5, y + 4.8);
    if (p.campaignName) {
      doc.setFontSize(6.5);
      doc.setTextColor(...MUTED);
      doc.text(truncateText(`Camp.: ${p.campaignName}`, 32), columns[2].x + 1.5, y + 8.6);
    }

    // Setor / Região
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.3);
    doc.setTextColor(...NAVY);
    doc.text(truncateText(m?.sector || p.nicho, 25), columns[3].x + 1.5, y + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...MUTED);
    doc.text(truncateText(p.regiao, 28), columns[3].x + 1.5, y + 8.6);

    // Status
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.3);
    const statusColor: [number, number, number] =
      p.status === 'Respondeu'
        ? VIOLET
        : p.status === 'Enviado'
          ? EMERALD
          : p.status === 'Pendente'
            ? AMBER
            : MUTED;
    doc.setTextColor(...statusColor);
    doc.text(truncateText(p.status, 15), columns[4].x + 1.5, y + 5.6);

    // Engajamento
    const engLabel = m?.engagementLabel || 'Ainda Não Enviado';
    const engColor: [number, number, number] =
      m?.engagementStatus === 'convertido' || m?.engagementStatus === 'alto_engajamento'
        ? EMERALD
        : m?.engagementStatus === 'respondeu'
          ? VIOLET
          : m?.engagementStatus === 'abriu_email'
            ? GOLD_DARK
            : MUTED;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(...engColor);
    doc.text(truncateText(engLabel, 24), columns[5].x + 1.5, y + 4.6);
    if (m?.totalOpens && m.totalOpens > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.6);
      doc.setTextColor(...MUTED);
      doc.text(
        `${m.totalOpens} leitura(s)${m.lastClientFamily ? ` | ${m.lastClientFamily}` : ''}`,
        columns[5].x + 1.5,
        y + 8.6,
      );
    }

    // Abertura %
    const openText = m && m.sentCount > 0 ? `${m.openRatePct.toFixed(0)}%` : '-';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(
      ...(m && m.openRatePct >= 50
        ? EMERALD
        : m && m.openRatePct > 0
          ? AMBER
          : MUTED),
    );
    doc.text(openText, columns[6].x + columns[6].w - 1.5, y + 5.6, { align: 'right' });

    // Último Envio
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...MUTED);
    doc.text(
      formatShortIsoDate(p.enviadoEm),
      columns[7].x + columns[7].w - 1.5,
      y + 5.6,
      { align: 'right' },
    );

    y += rowH;
  });
}

export function buildB2BProspectionExecutivePdf(input: B2BExecutivePdfInput): {
  doc: jsPDF;
  summary: B2BExecutiveSummary;
  filename: string;
} {
  const generatedAt = input.generatedAt ?? new Date();
  const generatedLabel = formatDatePt(generatedAt);
  const generatedBy = safePdfText(input.generatedBy || 'Admin D&M Integra Chile');
  const summary = buildB2BExecutiveSummary(
    input.prospects,
    input.engagementMap,
    input.criteria || {},
  );

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  drawExecutiveSummaryPage(
    doc,
    summary,
    pageW,
    generatedLabel,
    generatedBy,
    Boolean(input.selectionOnly),
  );

  drawDetailTablePages(
    doc,
    input.prospects,
    input.engagementMap,
    pageW,
    pageH,
    generatedBy,
  );

  drawFooters(doc, pageW, pageH, generatedLabel);

  const dateStamp = generatedAt.toISOString().slice(0, 10);
  const filename = `prospeccao-b2b-executivo-${dateStamp}.pdf`;
  return { doc, summary, filename };
}

export function downloadB2BProspectionExecutivePdf(input: B2BExecutivePdfInput): {
  filename: string;
  totalPages: number;
  count: number;
} {
  const { doc, filename } = buildB2BProspectionExecutivePdf(input);
  doc.save(filename);
  return {
    filename,
    totalPages: doc.getNumberOfPages(),
    count: input.prospects.length,
  };
}
