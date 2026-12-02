import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileDown,
  Printer,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { QrCodeSvg } from '../ui/DesignSystem';
import { formatCurrency, formatDateTimeBR } from '../../utils/formatters';
import type { SermigSimulatedReceipt } from '../../utils/sermigSimulator';

interface SermigSubmissionReceiptProps {
  receipt: SermigSimulatedReceipt;
  onRestart: () => void;
  onOpenPostProtocol?: () => void;
}

export const SermigSubmissionReceipt: React.FC<SermigSubmissionReceiptProps> = ({
  receipt,
  onRestart,
  onOpenPostProtocol,
}) => {
  const [pdfBusy, setPdfBusy] = useState(false);

  const handleDownloadPdf = async () => {
    setPdfBusy(true);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const margin = 44;
      const maxWidth = 507;
      let y = 48;

      // Cabeçalho institucional
      doc.setFillColor(0, 57, 166);
      doc.rect(0, 0, 595, 76, 'F');
      doc.setFillColor(213, 43, 30);
      doc.rect(0, 76, 595, 4, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.text('Comprobante de Ingreso Simulado — Portal SERMIG', margin, 36);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text('Ambiente de Treinamento D&M Integra Chile · Nenhum dado foi transmitido ao governo', margin, 56);

      y = 104;
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(`Folio Simulado: ${receipt.folioSolicitud}`, margin, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(71, 85, 105);
      doc.text(
        `Código verificador: ${receipt.codigoVerificacion}  |  Data: ${formatDateTimeBR(receipt.fechaHoraIngresoIso)}  |  Prontidão: ${receipt.readinessScore}/100`,
        margin,
        y + 16,
      );

      y += 38;
      doc.setDrawColor(203, 213, 225);
      doc.line(margin, y, margin + maxWidth, y);
      y += 18;

      const rows: [string, string][] = [
        ['Trâmite', receipt.tramiteLabelEs],
        ['Subcategoria', `${receipt.subcategoriaEs} (${receipt.subcategoriaPt})`],
        ['Titular Solicitante', receipt.titularCompleto],
        ['Documento', receipt.documentoResumo],
        ['E-mail de Notificação (Art. 146)', receipt.correoNotificacion],
        ['Destino no Chile', `${receipt.comunaDestino}, ${receipt.regionDestino}`],
        [
          'Expediente',
          `${receipt.totalDocumentosAnexados} documentos anexados · ${receipt.totalDependientes} dependente(s)`,
        ],
        [
          'Taxa Estimada (Orden de Giro)',
          `${formatCurrency(receipt.taxaEstimadaUsd, 'USD')} (≈ ${formatCurrency(receipt.taxaEstimadaBrl, 'BRL')}) — paga somente após aprovação`,
        ],
      ];

      for (const [label, value] of rows) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text(label, margin, y);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        const lines = doc.splitTextToSize(value || '—', maxWidth - 155);
        doc.text(lines, margin + 155, y);
        y += Math.max(18, lines.length * 13 + 6);
      }

      y += 10;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(0, 57, 166);
      doc.text('Auditoria do Treino (Itens Validados)', margin, y);
      y += 16;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(30, 41, 59);
      for (const item of receipt.passedChecks) {
        const lines = doc.splitTextToSize(`• ${item}`, maxWidth);
        doc.text(lines, margin, y);
        y += lines.length * 13 + 4;
      }

      if (receipt.warnings.length > 0) {
        y += 8;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(180, 83, 9);
        doc.text(`Pontos de Atenção antes do Envio Real (${receipt.warnings.length})`, margin, y);
        y += 15;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.2);
        for (const w of receipt.warnings) {
          const lines = doc.splitTextToSize(`! ${w.message}`, maxWidth);
          doc.text(lines, margin, y);
          y += lines.length * 13 + 4;
        }
      }

      y += 10;
      if (y > 680) {
        doc.addPage();
        y = 50;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(0, 57, 166);
      doc.text('Próximas Etapas no Portal SERMIG Real', margin, y);
      y += 16;

      for (const st of receipt.proximasEtapasReais) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`${st.ordem}. ${st.titulo} (${st.prazoReferencia})`, margin, y);
        y += 13;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(71, 85, 105);
        const lines = doc.splitTextToSize(st.detalhe, maxWidth);
        doc.text(lines, margin + 8, y);
        y += lines.length * 12 + 8;
      }

      doc.save(`comprovante-treino-sermig-${receipt.folioSolicitud.toLowerCase()}.pdf`);
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="sermig-simulated-receipt">
      {/* Comprovante oficial simulado */}
      <div className="rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] overflow-hidden bg-white dark:bg-[#0B1320]">
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border-b border-emerald-200 dark:border-emerald-800/60 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                Solicitud ingresada correctamente (Ambiente de Simulación)
              </p>
              <h4 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white mt-0.5">
                Comprobante de Ingreso de Solicitud — SERMIG
              </h4>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              disabled={pdfBusy}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#131F33] text-xs font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5 text-[#0039A6] dark:text-blue-400" aria-hidden="true" />
              {pdfBusy ? 'Gerando PDF...' : 'Baixar PDF do Treino'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#131F33] text-xs font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Imprimir
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#131F33] text-xs font-semibold text-[#475569] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Nova Simulação
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Bloco Folio + QR */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            <div className="space-y-1">
              <p className="text-xs text-[#64748B] dark:text-slate-400">ID / Número de Solicitud (Simulado)</p>
              <p
                className="font-mono text-2xl sm:text-3xl font-bold text-[#0039A6] dark:text-blue-400 tabular-nums tracking-tight"
                data-testid="sermig-receipt-folio"
              >
                {receipt.folioSolicitud}
              </p>
              <p className="text-xs text-[#475569] dark:text-slate-300 font-mono tabular-nums">
                Código verificador: {receipt.codigoVerificacion} · {formatDateTimeBR(receipt.fechaHoraIngresoIso)}
              </p>
            </div>
            <div className="flex items-center gap-3 self-start sm:self-center">
              <div className="p-2 rounded-lg bg-white dark:bg-[#0D1422] border border-[#E2E8F0] dark:border-[#1E2E47]">
                <QrCodeSvg value={`${receipt.folioSolicitud}|${receipt.codigoVerificacion}`} size={64} />
              </div>
            </div>
          </div>

          {/* CTA de continuação natural para o Simulador Pós-Protocolo */}
          {onOpenPostProtocol && (
            <div className="p-4 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/30 border border-[#0039A6]/25 dark:border-blue-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
              <div className="space-y-0.5 text-xs">
                <p className="font-bold text-[#0039A6] dark:text-blue-300">
                  Continue o treinamento: o que fazer após protocolar?
                </p>
                <p className="text-[#334155] dark:text-slate-300">
                  Use este folio para simular <strong>Subsanación (5 dias úteis)</strong>, pagamento da{' '}
                  <strong>Orden de Giro</strong> e download do <strong>Estampado Electrónico + RUT</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPostProtocol}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0039A6] hover:bg-[#002F87] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                Simular Pós-Protocolo
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Tabela de dados protocolados */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
            <div className="pb-2 border-b border-[#F1F5F9] dark:border-[#1E293B]">
              <dt className="text-[#64748B] dark:text-slate-400">Trámite</dt>
              <dd className="font-semibold text-[#0F172A] dark:text-white mt-0.5">{receipt.tramiteLabelEs}</dd>
            </div>
            <div className="pb-2 border-b border-[#F1F5F9] dark:border-[#1E293B]">
              <dt className="text-[#64748B] dark:text-slate-400">Subcategoría Migratoria</dt>
              <dd className="font-semibold text-[#0F172A] dark:text-white mt-0.5">
                {receipt.subcategoriaEs && receipt.subcategoriaPt
                  ? `${receipt.subcategoriaEs} (${receipt.subcategoriaPt})`
                  : receipt.subcategoriaEs || receipt.subcategoriaPt || 'Residencia Temporal'}
              </dd>
            </div>
            <div className="pb-2 border-b border-[#F1F5F9] dark:border-[#1E293B]">
              <dt className="text-[#64748B] dark:text-slate-400">Titular Solicitante</dt>
              <dd className="font-semibold text-[#0F172A] dark:text-white mt-0.5">{receipt.titularCompleto}</dd>
            </div>
            <div className="pb-2 border-b border-[#F1F5F9] dark:border-[#1E293B]">
              <dt className="text-[#64748B] dark:text-slate-400">Documento de Identificación</dt>
              <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5">{receipt.documentoResumo}</dd>
            </div>
            <div className="pb-2 border-b border-[#F1F5F9] dark:border-[#1E293B]">
              <dt className="text-[#64748B] dark:text-slate-400">Correo de Notificación Oficial (Art. 146)</dt>
              <dd className="font-semibold text-[#0F172A] dark:text-white mt-0.5">{receipt.correoNotificacion}</dd>
            </div>
            <div className="pb-2 border-b border-[#F1F5F9] dark:border-[#1E293B]">
              <dt className="text-[#64748B] dark:text-slate-400">Resumen de Expediente</dt>
              <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5 tabular-nums">
                {receipt.totalDocumentosAnexados} documentos anexados · {receipt.totalDependientes} dependente(s)
              </dd>
            </div>
          </dl>

          <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#131F33]/60 border border-[#E2E8F0] dark:border-[#1E293B] text-xs text-[#334155] dark:text-slate-300">
            <strong className="text-[#0F172A] dark:text-white">Importante sobre taxas:</strong> Na data do envio no
            portal SERMIG o valor pago é <strong className="font-mono">USD 0,00</strong>. A taxa migratória estimada
            em <strong className="font-mono">{formatCurrency(receipt.taxaEstimadaUsd, 'USD')}</strong> (≈{' '}
            <strong className="font-mono">{formatCurrency(receipt.taxaEstimadaBrl, 'BRL')}</strong>) só é cobrada
            meses depois, após a aprovação, mediante Orden de Giro.
          </div>
        </div>
      </div>

      {/* Auditoria de Treino D&M + Próximas etapas no portal real */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1320] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h5 className="text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Auditoria do Seu Treino
            </h5>
            <span className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
              {receipt.readinessScore}/100
            </span>
          </div>

          <ul className="space-y-1.5 text-xs text-[#334155] dark:text-slate-300">
            {receipt.passedChecks.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {receipt.warnings.length > 0 && (
            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] space-y-1.5">
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                Pontos de atenção antes do envio real ({receipt.warnings.length})
              </p>
              {receipt.warnings.map((w, idx) => (
                <div key={`${w.field}-${idx}`} className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{w.message}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1320] p-5 space-y-3">
          <h5 className="text-sm font-bold text-[#0F172A] dark:text-white">
            O que acontece depois no Portal SERMIG real
          </h5>
          <ol className="space-y-2.5 text-xs">
            {receipt.proximasEtapasReais.map((stage) => (
              <li key={stage.ordem} className="space-y-0.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0F172A] dark:text-white">
                    {stage.ordem}. {stage.titulo}
                  </span>
                  <span className="font-mono text-[11px] text-[#0039A6] dark:text-blue-400 tabular-nums">
                    {stage.prazoReferencia}
                  </span>
                </div>
                <p className="text-[#475569] dark:text-slate-300 leading-relaxed">{stage.detalhe}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
};
