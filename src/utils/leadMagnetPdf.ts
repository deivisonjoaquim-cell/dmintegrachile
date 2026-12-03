import { jsPDF } from 'jspdf';
import type { EmpresaConfig } from '../types/domain';
import type { LeadMagnetDossierPayload } from './breakthroughToolsEngine';
import { formatClp } from './chileCostOfLiving';

const NAVY: [number, number, number] = [7, 14, 28];
const NAVY_SOFT: [number, number, number] = [19, 34, 61];
const GOLD: [number, number, number] = [201, 168, 106];
const ROYAL: [number, number, number] = [15, 61, 145];
const SURFACE: [number, number, number] = [247, 248, 250];
const BORDER: [number, number, number] = [226, 232, 240];
const INK: [number, number, number] = [11, 22, 40];
const MUTED: [number, number, number] = [75, 85, 99];
const WHITE: [number, number, number] = [255, 255, 255];

function cleanPdfText(value: unknown, fallback = '-'): string {
  if (value === null || value === undefined) return fallback;
  const normalized = String(value)
    .replace(/\u2014/g, '-')
    .replace(/\u2013/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return normalized.length > 0 ? normalized : fallback;
}

export interface DownloadLeadMagnetPdfParams {
  empresa: EmpresaConfig;
  prospect: {
    nome: string;
    whatsapp: string;
    email: string;
    cidadeUf?: string;
  };
  dossier: LeadMagnetDossierPayload;
  protocolCode: string;
}

export function downloadLeadMagnetDossierPdf(params: DownloadLeadMagnetPdfParams): string {
  const { empresa, prospect, dossier, protocolCode } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentW = pageW - margin * 2;

  const brandName = cleanPdfText(empresa.nome_empresa || 'D&M Integra Chile');
  const todayLabel = new Date().toLocaleDateString('pt-BR');

  const drawFooter = (pageNum: number) => {
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.line(margin, pageH - 16, pageW - margin, pageH - 16);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(
      cleanPdfText(`${brandName} | ${empresa.email || ''} | WhatsApp: ${empresa.whatsapp || ''}`),
      margin,
      pageH - 11,
    );
    doc.text(`Protocolo ${cleanPdfText(protocolCode)} · Pag. ${pageNum}`, pageW - margin, pageH - 11, {
      align: 'right',
    });
  };

  let pageNumber = 1;

  // 1. Executive Dark Navy Header Band
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, 42, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, 42, pageW, 1.4, 'F');

  doc.setTextColor(...GOLD);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('DOSSIE EXECUTIVO DE PLANEJAMENTO MIGRATORIO · BRASIL -> CHILE', margin, 13);

  doc.setTextColor(...WHITE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(cleanPdfText(dossier.toolTitle), margin, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(215, 224, 236);
  const subLines = doc.splitTextToSize(cleanPdfText(dossier.subtitle), contentW - 45);
  doc.text(subLines.slice(0, 2), margin, 29);

  // Right metadata badge inside header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...GOLD);
  doc.text(`REF: ${cleanPdfText(protocolCode)}`, pageW - margin, 13, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(215, 224, 236);
  doc.text(`Emitido em ${todayLabel}`, pageW - margin, 19, { align: 'right' });
  doc.text(
    cleanPdfText(`Cambio: R$ 1 = CLP ${dossier.exchangeRateBrlClp.toFixed(2).replace('.', ',')}`),
    pageW - margin,
    25,
    { align: 'right' },
  );
  doc.text(cleanPdfText(`1 UF = ${formatClp(dossier.ufRateClp)}`), pageW - margin, 31, {
    align: 'right',
  });

  let y = 51;

  // 2. Prospect Identity & Headline Summary Card
  doc.setFillColor(...SURFACE);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(margin, y, contentW, 24, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...ROYAL);
  doc.text('PREPARADO EXCLUSIVAMENTE PARA', margin + 5, y + 6.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...INK);
  doc.text(cleanPdfText(prospect.nome), margin + 5, y + 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  const contactLine = [
    `WhatsApp: ${cleanPdfText(prospect.whatsapp)}`,
    `E-mail: ${cleanPdfText(prospect.email)}`,
    prospect.cidadeUf ? `Origem: ${cleanPdfText(prospect.cidadeUf)}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  doc.text(contactLine, margin + 5, y + 19.5);

  y += 30;

  // 3. Diagnostic Headline Banner
  doc.setFillColor(...NAVY_SOFT);
  const headlineLines = doc.splitTextToSize(cleanPdfText(dossier.headline), contentW - 12);
  const bannerH = Math.max(16, headlineLines.length * 5.5 + 10);
  doc.roundedRect(margin, y, contentW, bannerH, 2.5, 2.5, 'F');
  doc.setTextColor(...WHITE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(headlineLines, margin + 6, y + 8);
  y += bannerH + 6;

  // 4. KPI Grid (up to 4 KPIs in 1 row)
  const kpis = dossier.kpis.slice(0, 4);
  if (kpis.length > 0) {
    const gap = 3.5;
    const cardW = (contentW - gap * (kpis.length - 1)) / kpis.length;
    const cardH = 22;

    kpis.forEach((kpi, idx) => {
      const x = margin + idx * (cardW + gap);
      doc.setFillColor(...WHITE);
      doc.setDrawColor(...BORDER);
      doc.roundedRect(x, y, cardW, cardH, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(...MUTED);
      doc.text(cleanPdfText(kpi.label).toUpperCase(), x + 3.5, y + 6);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(...INK);
      const valText = doc.splitTextToSize(cleanPdfText(kpi.value), cardW - 7)[0] || '-';
      doc.text(valText, x + 3.5, y + 13.5);

      if (kpi.sublabel) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(...ROYAL);
        const subText = doc.splitTextToSize(cleanPdfText(kpi.sublabel), cardW - 7)[0] || '';
        doc.text(subText, x + 3.5, y + 19);
      }
    });

    y += cardH + 8;
  }

  // 5. Detailed Sections
  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - 22) {
      drawFooter(pageNumber);
      doc.addPage();
      pageNumber += 1;
      y = 18;
    }
  };

  for (const section of dossier.sections) {
    ensureSpace(22);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...NAVY);
    doc.text(cleanPdfText(section.title), margin, y);
    y += 2;
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.5);
    doc.line(margin, y, margin + 28, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...INK);

    for (const bullet of section.bullets) {
      const wrapped = doc.splitTextToSize(`* ${cleanPdfText(bullet)}`, contentW - 4);
      ensureSpace(wrapped.length * 4.5 + 3);
      doc.text(wrapped, margin + 2, y);
      y += wrapped.length * 4.5 + 2;
    }

    y += 4;
  }

  // 6. Next Steps Executive Callout
  ensureSpace(28);
  doc.setFillColor(...SURFACE);
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.45);
  doc.roundedRect(margin, y, contentW, 24, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text('Proximo Passo Recomendado · Validacao Juridica D&M Integra Chile', margin + 5, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  const nextStepsText = doc.splitTextToSize(
    cleanPdfText(
      `Este dossie foi gerado automaticamente com parametros atuais da Ley N 21.325 e cambio em tempo real. Para validar seu enquadramento definitivo e receber seu plano de acao oficial, fale com nossa equipe no WhatsApp ${empresa.whatsapp || ''} citando o protocolo ${protocolCode}.`,
    ),
    contentW - 10,
  );
  doc.text(nextStepsText, margin + 5, y + 13);

  drawFooter(pageNumber);

  const safeSlug = cleanPdfText(prospect.nome)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  const fileName = `dossie-dm-integra-chile-${dossier.toolId}-${safeSlug || 'simulacao'}.pdf`;
  doc.save(fileName);
  return fileName;
}
