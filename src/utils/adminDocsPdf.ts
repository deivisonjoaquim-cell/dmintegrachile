import { jsPDF } from 'jspdf';
import type { EmpresaConfig } from '../types/domain';
import type {
  ExecutivePresentationDeck,
  ManualChapter,
  ManualFaqItem,
  ManualShortcutItem,
  RoutineBlock,
} from './adminDocsLibrary';

const NAVY: [number, number, number] = [7, 14, 28];
const NAVY_ALT: [number, number, number] = [17, 30, 51];
const GOLD: [number, number, number] = [201, 168, 106];
const GOLD_BRIGHT: [number, number, number] = [229, 199, 123];
const ROYAL: [number, number, number] = [15, 61, 145];
const SURFACE: [number, number, number] = [247, 248, 250];
const BORDER: [number, number, number] = [222, 228, 236];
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
    .replace(/\u2194/g, '<->')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/\u00D7/g, 'x')
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return normalized.length > 0 ? normalized : fallback;
}

export function downloadAdminManualPdf(params: {
  empresa: EmpresaConfig;
  chapters: ManualChapter[];
  routines: RoutineBlock[];
  faqs?: ManualFaqItem[];
  shortcuts?: ManualShortcutItem[];
}): string {
  const { empresa, chapters, routines, faqs = [], shortcuts = [] } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentW = pageW - margin * 2;

  const brand = cleanPdfText(empresa.nome_empresa || 'D&M Integra Chile');
  const today = new Date().toLocaleDateString('pt-BR');
  let pageNum = 1;

  const drawFooter = (num: number) => {
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.line(margin, pageH - 15, pageW - margin, pageH - 15);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(cleanPdfText(`${brand} · Apostila Oficial de Uso do Painel Administrativo`), margin, pageH - 10);
    doc.text(`Pag. ${num}`, pageW - margin, pageH - 10, { align: 'right' });
  };

  // --- COVER PAGE ---
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, pageH, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, 0, pageW, 3.2, 'F');
  doc.rect(margin, 32, 30, 1.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...GOLD_BRIGHT);
  doc.text('MANUAL OPERACIONAL INTERNO · GUIA COMPLETO DA EQUIPE', margin, 43);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(...WHITE);
  const coverTitleLines = doc.splitTextToSize('Apostila Oficial de Uso do Painel Administrativo', contentW);
  doc.text(coverTitleLines, margin, 60);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  doc.setTextColor(203, 213, 225);
  const coverSubLines = doc.splitTextToSize(
    cleanPdfText(
      `Manual pratico passo a passo da plataforma ${brand}: fluxo cadenciado em 6 etapas, Portal do Cliente, Simulador SERMIG, captacao com 7 ferramentas, rede de parceiros B2B e governanca LGPD.`,
    ),
    contentW - 10,
  );
  doc.text(coverSubLines, margin, 82);

  // Table of Contents box on Cover
  const tocY = 114;
  doc.setFillColor(...NAVY_ALT);
  doc.setDrawColor(40, 62, 95);
  doc.roundedRect(margin, tocY, contentW, 110, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...GOLD_BRIGHT);
  doc.text('SUMARIO DOS MODULOS', margin + 7, tocY + 11);

  let ty = tocY + 21;
  chapters.forEach((ch) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...GOLD_BRIGHT);
    doc.text(`${ch.number}.`, margin + 7, ty);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...WHITE);
    const titleLine = doc.splitTextToSize(cleanPdfText(ch.title), contentW - 26)[0] || '';
    doc.text(titleLine, margin + 16, ty);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(175, 190, 210);
    doc.text(cleanPdfText(`${ch.audience} · ${ch.whereInPanel}`), margin + 16, ty + 4.5);
    ty += 14;
  });

  // Cover Bottom Meta
  doc.setDrawColor(40, 62, 95);
  doc.line(margin, pageH - 36, pageW - margin, pageH - 36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...WHITE);
  doc.text(brand, margin, pageH - 27);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 196, 218);
  doc.text(
    cleanPdfText(
      `Edicao atualizada em ${today} · Responsavel: ${empresa.responsavel_tecnico || 'Diretoria Tecnica'}`,
    ),
    margin,
    pageH - 20,
  );

  // --- CONTENT PAGES ---
  doc.addPage();
  pageNum += 1;
  let y = 20;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 22) {
      drawFooter(pageNum);
      doc.addPage();
      pageNum += 1;
      y = 20;
    }
  };

  for (const ch of chapters) {
    ensureSpace(44);

    // Chapter Header Banner
    doc.setFillColor(...NAVY);
    doc.roundedRect(margin, y, contentW, 20, 2.5, 2.5, 'F');
    doc.setFillColor(...GOLD);
    doc.rect(margin, y + 18.8, contentW, 1.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...GOLD_BRIGHT);
    doc.text(cleanPdfText(`CAPITULO ${ch.number} · ${ch.audience.toUpperCase()} · ${ch.readTimeMin} MIN`), margin + 5, y + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...WHITE);
    doc.text(cleanPdfText(ch.title), margin + 5, y + 14.5);
    y += 25;

    // Location + Summary
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...ROYAL);
    doc.text(cleanPdfText(`Onde acessar: ${ch.whereInPanel}`), margin, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    const sumLines = doc.splitTextToSize(cleanPdfText(ch.summary), contentW);
    doc.text(sumLines, margin, y);
    y += sumLines.length * 4.4 + 4;

    // Steps
    for (const [idx, step] of ch.steps.entries()) {
      const detailLines = doc.splitTextToSize(cleanPdfText(step.detail), contentW - 8);
      const tipLines = step.tip ? doc.splitTextToSize(`Dica pratica: ${cleanPdfText(step.tip)}`, contentW - 12) : [];
      const blockH = 7 + detailLines.length * 4.3 + (tipLines.length > 0 ? tipLines.length * 4 + 4 : 0) + 4;
      ensureSpace(blockH);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...INK);
      doc.text(`${ch.number}.${idx + 1}  ${cleanPdfText(step.title)}`, margin, y);
      y += 4.8;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(...MUTED);
      doc.text(detailLines, margin + 4, y);
      y += detailLines.length * 4.3 + 2;

      if (tipLines.length > 0) {
        doc.setFillColor(...SURFACE);
        doc.setDrawColor(...GOLD);
        doc.setLineWidth(0.35);
        const boxH = tipLines.length * 4 + 4.5;
        doc.roundedRect(margin + 4, y, contentW - 4, boxH, 1.5, 1.5, 'FD');
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.2);
        doc.setTextColor(...NAVY);
        doc.text(tipLines, margin + 7, y + 4.5);
        y += boxH + 3.5;
      } else {
        y += 2;
      }
    }

    // Chapter Checklist Box
    const checkNeeded = 12 + ch.checklist.length * 5.2;
    ensureSpace(checkNeeded);
    doc.setFillColor(...SURFACE);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, y, contentW, checkNeeded - 2, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...NAVY);
    doc.text('CHECKLIST DE CONFORMIDADE DO MODULO', margin + 5, y + 6);

    let cy = y + 11.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(...INK);
    for (const item of ch.checklist) {
      const line = doc.splitTextToSize(`[  ]  ${cleanPdfText(item)}`, contentW - 10)[0] || '';
      doc.text(line, margin + 5, cy);
      cy += 4.8;
    }

    y += checkNeeded + 7;
  }

  // --- ROUTINES PAGE ---
  ensureSpace(75);
  doc.setFillColor(...NAVY);
  doc.roundedRect(margin, y, contentW, 18, 2.5, 2.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...GOLD_BRIGHT);
  doc.text('APENDICE OPERACIONAL · CADENCIA RECOMENDADA', margin + 5, y + 6.5);
  doc.setFontSize(11.5);
  doc.setTextColor(...WHITE);
  doc.text('Rotina Diaria e Semanal de Alta Performance da Equipe', margin + 5, y + 13.5);
  y += 24;

  for (const block of routines) {
    const blockNeeded = 14 + block.items.length * 6;
    ensureSpace(blockNeeded);
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(margin, y, contentW, blockNeeded - 2, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...NAVY);
    doc.text(`${cleanPdfText(block.period)}  (${cleanPdfText(block.cadence)})`, margin + 5, y + 7);

    let ry = y + 13;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.6);
    doc.setTextColor(...INK);
    for (const item of block.items) {
      const wrapped = doc.splitTextToSize(`* ${cleanPdfText(item)}`, contentW - 10);
      doc.text(wrapped, margin + 5, ry);
      ry += wrapped.length * 4.5 + 1.5;
    }
    y += blockNeeded + 4;
  }

  // --- FAQ & SHORTCUTS APPENDIX ---
  if (faqs.length > 0) {
    ensureSpace(50);
    doc.setFillColor(...NAVY);
    doc.roundedRect(margin, y, contentW, 18, 2.5, 2.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...GOLD_BRIGHT);
    doc.text('SOLUCAO RAPIDA · DUVIDAS FREQUENTES DA EQUIPE', margin + 5, y + 6.5);
    doc.setFontSize(11.5);
    doc.setTextColor(...WHITE);
    doc.text('Perguntas Frequentes de Operacao do Painel (FAQ)', margin + 5, y + 13.5);
    y += 24;

    for (const faq of faqs) {
      const qLines = doc.splitTextToSize(cleanPdfText(faq.question), contentW - 10);
      const aLines = doc.splitTextToSize(cleanPdfText(faq.answer), contentW - 10);
      const boxH = 11 + qLines.length * 4.5 + aLines.length * 4.2;
      ensureSpace(boxH + 3);

      doc.setFillColor(...SURFACE);
      doc.setDrawColor(...BORDER);
      doc.roundedRect(margin, y, contentW, boxH, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...NAVY);
      doc.text(qLines, margin + 5, y + 6);

      const ay = y + 6 + qLines.length * 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      doc.setTextColor(...MUTED);
      doc.text(aLines, margin + 5, ay);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...ROYAL);
      doc.text(cleanPdfText(`Onde resolver: ${faq.whereToFix}`), margin + 5, ay + aLines.length * 4.2 + 1.5);

      y += boxH + 3.5;
    }
  }

  if (shortcuts.length > 0) {
    const sNeeded = 20 + shortcuts.length * 7;
    ensureSpace(sNeeded);
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...GOLD);
    doc.roundedRect(margin, y, contentW, sNeeded - 2, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    doc.text('ATALHOS DE TECLADO & NAVEGACAO RAPIDA', margin + 5, y + 7);
    let sy = y + 14;
    for (const sc of shortcuts) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...ROYAL);
      doc.text(`[${cleanPdfText(sc.keys)}]`, margin + 5, sy);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...INK);
      const desc = doc.splitTextToSize(`${cleanPdfText(sc.action)} - ${cleanPdfText(sc.detail)}`, contentW - 34)[0] || '';
      doc.text(desc, margin + 28, sy);
      sy += 6.5;
    }
  }

  drawFooter(pageNum);

  const fileName = `manual-uso-painel-dm-integra-chile.pdf`;
  doc.save(fileName);
  return fileName;
}

export function downloadExecutivePresentationPdf(params: {
  empresa: EmpresaConfig;
  deck: ExecutivePresentationDeck;
  orientation: 'landscape' | 'portrait';
}): string {
  const { empresa, deck, orientation } = params;
  const isLandscape = orientation === 'landscape';
  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: isLandscape ? [297, 167] : 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = isLandscape ? 18 : 16;
  const contentW = pageW - margin * 2;
  const brand = cleanPdfText(empresa.nome_empresa || 'D&M Integra Chile');
  const totalSlides = deck.slides.length;

  const drawSlideFooter = (slideNum: number, darkBg: boolean) => {
    const lineY = pageH - 13;
    doc.setDrawColor(darkBg ? 38 : 222, darkBg ? 58 : 228, darkBg ? 92 : 236);
    doc.setLineWidth(0.28);
    doc.line(margin, lineY, pageW - margin, lineY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(darkBg ? 170 : 100, darkBg ? 185 : 112, darkBg ? 205 : 128);
    doc.text(
      cleanPdfText(`${brand}  |  ${deck.recipientName}  |  Ref. ${deck.referenceCode}`),
      margin,
      pageH - 7.5,
    );
    doc.text(
      `${String(slideNum).padStart(2, '0')} / ${String(totalSlides).padStart(2, '0')}`,
      pageW - margin,
      pageH - 7.5,
      { align: 'right' },
    );
  };

  deck.slides.forEach((slide, index) => {
    if (index > 0) doc.addPage();
    const isDarkSlide = slide.theme === 'cover' || slide.theme === 'closing';

    if (isDarkSlide) {
      doc.setFillColor(...NAVY);
      doc.rect(0, 0, pageW, pageH, 'F');
      doc.setFillColor(...GOLD);
      doc.rect(0, 0, pageW, 2.8, 'F');
    } else {
      doc.setFillColor(...WHITE);
      doc.rect(0, 0, pageW, pageH, 'F');
      doc.setFillColor(...NAVY);
      doc.rect(0, 0, pageW, 2.4, 'F');
      doc.setFillColor(...GOLD);
      doc.rect(0, 2.4, 52, 2.4, 'F');
    }

    let y = isLandscape ? 20 : 24;

    // Header brand tag top-right
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...(isDarkSlide ? GOLD_BRIGHT : ROYAL));
    doc.text(cleanPdfText(brand).toUpperCase(), pageW - margin, 14, { align: 'right' });

    // Kicker
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...(isDarkSlide ? GOLD_BRIGHT : ROYAL));
    doc.text(cleanPdfText(slide.kicker), margin, y);
    y += 3;
    doc.setFillColor(...GOLD);
    doc.rect(margin, y, 24, 0.9, 'F');
    y += 9;

    // Main Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isDarkSlide ? (isLandscape ? 23 : 21) : isLandscape ? 18 : 17);
    doc.setTextColor(...(isDarkSlide ? WHITE : INK));
    const titleLines = doc.splitTextToSize(cleanPdfText(slide.title), contentW);
    doc.text(titleLines, margin, y);
    y += titleLines.length * (isDarkSlide ? 9.5 : 7.8) + 2.5;

    // Subtitle
    if (slide.subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(...(isDarkSlide ? ([203, 213, 225] as [number, number, number]) : MUTED));
      const subLines = doc.splitTextToSize(cleanPdfText(slide.subtitle), contentW - (isLandscape ? 24 : 0));
      doc.text(subLines, margin, y);
      y += subLines.length * 5.2 + 7;
    } else {
      y += 4;
    }

    // KPI Grid Row
    if (slide.kpis && slide.kpis.length > 0) {
      const kpis = slide.kpis.slice(0, 4);
      const gap = 4.5;
      const cardW = (contentW - gap * (kpis.length - 1)) / kpis.length;
      const cardH = 25;

      kpis.forEach((kpi, kIdx) => {
        const x = margin + kIdx * (cardW + gap);
        if (isDarkSlide) {
          doc.setFillColor(...NAVY_ALT);
          doc.setDrawColor(46, 70, 108);
        } else {
          doc.setFillColor(...SURFACE);
          doc.setDrawColor(...BORDER);
        }
        doc.setLineWidth(0.35);
        doc.roundedRect(x, y, cardW, cardH, 2.2, 2.2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.2);
        doc.setTextColor(...(isDarkSlide ? GOLD_BRIGHT : MUTED));
        doc.text(cleanPdfText(kpi.label).toUpperCase(), x + 4, y + 6.5);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11.5);
        doc.setTextColor(...(isDarkSlide ? WHITE : INK));
        const valText = doc.splitTextToSize(cleanPdfText(kpi.value), cardW - 8)[0] || '-';
        doc.text(valText, x + 4, y + 14.5);

        if (kpi.sublabel) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.4);
          doc.setTextColor(...(isDarkSlide ? ([185, 200, 220] as [number, number, number]) : ROYAL));
          const subText = doc.splitTextToSize(cleanPdfText(kpi.sublabel), cardW - 8)[0] || '';
          doc.text(subText, x + 4, y + 20.8);
        }
      });

      y += cardH + 8;
    }

    // Two-Column Comparison Blocks
    if (slide.columns && slide.columns.length > 0) {
      const gap = 6;
      const colW = (contentW - gap) / 2;
      const colH = isLandscape ? Math.min(82, pageH - y - 20) : 108;

      slide.columns.slice(0, 2).forEach((col, cIdx) => {
        const x = margin + cIdx * (colW + gap);
        const darkCard = Boolean(col.highlight);
        if (darkCard) {
          doc.setFillColor(...NAVY);
          doc.setDrawColor(...GOLD);
        } else {
          doc.setFillColor(...SURFACE);
          doc.setDrawColor(...BORDER);
        }
        doc.setLineWidth(darkCard ? 0.5 : 0.35);
        doc.roundedRect(x, y, colW, colH, 2.8, 2.8, 'FD');

        let cy = y + 8;
        if (col.kicker) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.5);
          doc.setTextColor(...(darkCard ? GOLD_BRIGHT : ROYAL));
          doc.text(cleanPdfText(col.kicker), x + 6, cy);
          cy += 6;
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12.5);
        doc.setTextColor(...(darkCard ? WHITE : INK));
        doc.text(cleanPdfText(col.title), x + 6, cy);
        cy += 8;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(...(darkCard ? ([220, 228, 240] as [number, number, number]) : INK));
        for (const bullet of col.bullets) {
          const lines = doc.splitTextToSize(`* ${cleanPdfText(bullet)}`, colW - 12);
          if (cy + lines.length * 4.4 > y + colH - 4) break;
          doc.text(lines, x + 6, cy);
          cy += lines.length * 4.4 + 2.6;
        }
      });

      y += colH + 6;
    }

    // Bullet List
    if (slide.bullets && slide.bullets.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isLandscape ? 9.8 : 10);
      doc.setTextColor(...(isDarkSlide ? ([226, 232, 240] as [number, number, number]) : INK));

      for (const bullet of slide.bullets) {
        const wrapped = doc.splitTextToSize(cleanPdfText(bullet), contentW - 8);
        if (y + wrapped.length * 5 > pageH - 28) break;
        doc.setFillColor(...GOLD);
        doc.circle(margin + 2, y - 1.3, 1.1, 'F');
        doc.text(wrapped, margin + 6.5, y);
        y += wrapped.length * 4.9 + 3.2;
      }
    }

    // Callout Box
    if (slide.callout && y + 20 < pageH - 16) {
      const bodyLines = doc.splitTextToSize(cleanPdfText(slide.callout.body), contentW - 12);
      const boxH = Math.max(17, bodyLines.length * 4.4 + 10);
      if (isDarkSlide) {
        doc.setFillColor(...NAVY_ALT);
        doc.setDrawColor(...GOLD);
      } else {
        doc.setFillColor(...SURFACE);
        doc.setDrawColor(...GOLD);
      }
      doc.setLineWidth(0.45);
      doc.roundedRect(margin, y + 2, contentW, boxH, 2.2, 2.2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(...(isDarkSlide ? GOLD_BRIGHT : NAVY));
      doc.text(cleanPdfText(slide.callout.title), margin + 5.5, y + 8.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      doc.setTextColor(...(isDarkSlide ? ([210, 222, 238] as [number, number, number]) : MUTED));
      doc.text(bodyLines, margin + 5.5, y + 14);
    }

    // Cover metadata stamp
    if (slide.theme === 'cover') {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(185, 198, 218);
      doc.text(
        cleanPdfText(`${deck.recipientLabel}: ${deck.recipientName}  |  Emitido em ${deck.preparedDateLabel}`),
        margin,
        pageH - 19,
      );
    }

    drawSlideFooter(slide.slideNumber, isDarkSlide);
  });

  const suffix = isLandscape ? 'apresentacao-slides' : 'proposta-a4';
  const fileName = `${deck.fileSlug}-${suffix}.pdf`;
  doc.save(fileName);
  return fileName;
}
