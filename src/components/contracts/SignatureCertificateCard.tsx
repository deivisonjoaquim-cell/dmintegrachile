import React from 'react';
import { Award, CheckCircle2, Clock, ExternalLink, FileCheck2, ShieldCheck } from 'lucide-react';
import type { EmpresaConfig, GeneratedDocument } from '../../types/domain';
import {
  DEFAULT_CONTRATADO_PF_CARGO,
  DEFAULT_CONTRATADO_PF_NOME,
  buildSignatureCertificateSummary,
  resolveDirectorIdentity,
} from '../../utils/contractSignature';
import { formatDateTimeBR, getSafeHref } from '../../utils/formatters';

interface SignatureCertificateCardProps {
  doc: Partial<GeneratedDocument>;
  empresa?: Partial<EmpresaConfig>;
  fallbackSigner?: { nome?: string; email?: string; documento?: string };
  compact?: boolean;
}

/**
 * Certificado institucional bilateral de assinatura eletrônica exibido no documento A4,
 * no Portal do Cliente e no Painel da Consultoria (Diretor Técnico + Contratante/Titular).
 */
export const SignatureCertificateCard: React.FC<SignatureCertificateCardProps> = ({
  doc,
  empresa,
  fallbackSigner,
  compact = false,
}) => {
  const directorFallback = empresa ? resolveDirectorIdentity(empresa) : undefined;
  const cert = buildSignatureCertificateSummary(doc, fallbackSigner, directorFallback);

  if (!cert.hasSignature && !cert.hasDirectorSignature && !cert.confirmedReadAtIso) return null;

  const isBilateralComplete = cert.hasSignature && cert.hasDirectorSignature;

  return (
    <div
      data-testid="signature-certificate-card"
      className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/55 dark:bg-emerald-950/25 p-4 space-y-3.5 print-avoid-break"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/80 dark:border-emerald-900/50 pb-2.5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <div>
            <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
              {isBilateralComplete
                ? 'Certificado Bilateral de Assinaturas Eletrônicas'
                : 'Certificado de Assinatura Eletrônica e Auditoria'}
            </p>
            <p className="text-[10px] text-emerald-800/85 dark:text-emerald-300/85">
              {isBilateralComplete
                ? 'Assinado pelo Contratado (PF) e pelo Contratante · Integridade SHA-256 verificada'
                : cert.hasDirectorSignature && !cert.hasSignature
                  ? 'Assinado pelo Contratado (PF) · Aguardando assinatura eletrônica do Contratante'
                  : cert.hasSignature && cert.requiresDirectorSignature && !cert.hasDirectorSignature
                    ? 'Assinado pelo Contratante · Pendente de contra-assinatura do Contratado (PF)'
                    : 'Registro eletrônico auditado com código de verificação'}
            </p>
          </div>
        </div>
        {cert.verificationCode && (
          <p className="text-[11px] font-mono tabular-nums text-emerald-800 dark:text-emerald-300">
            Cód. {cert.verificationCode}
          </p>
        )}
      </div>

      {/* Grade Bilateral de Assinaturas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Parte 1: Contratado (PF) */}
        <div className="bg-white dark:bg-slate-900/70 border border-emerald-200/80 dark:border-emerald-900/50 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.06em] text-[#8C6D14] dark:text-[#E5C76B]">
              <Award className="w-3 h-3 shrink-0" />
              {cert.directorRole || DEFAULT_CONTRATADO_PF_CARGO}
            </span>
            {cert.hasDirectorSignature ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                Assinado
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 dark:text-amber-400">
                <Clock className="w-3 h-3 shrink-0" />
                Pendente
              </span>
            )}
          </div>

          {cert.directorSignatureImageUrl && (
            <div className="bg-[#FAF8F4] border border-slate-200 dark:border-[#1E2E47] rounded-md px-2.5 py-2">
              <img
                src={cert.directorSignatureImageUrl}
                alt={`Assinatura eletrônica do ${cert.directorRole}`}
                className={`${compact ? 'h-10' : 'h-12'} max-w-full object-contain`}
              />
            </div>
          )}

          <div className="space-y-0.5 text-[11px] text-slate-700 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">
              {cert.directorName || DEFAULT_CONTRATADO_PF_NOME}
            </p>
            {cert.directorDocument && (
              <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                {cert.directorDocument}
              </p>
            )}
            {cert.directorSignedAtIso && (
              <p className="font-mono text-[10px] text-emerald-800 dark:text-emerald-300 tabular-nums">
                {formatDateTimeBR(cert.directorSignedAtIso)} · {cert.directorMethodLabel}
              </p>
            )}
            {cert.directorHashFull && (
              <p
                className="font-mono text-[9.5px] text-slate-500 dark:text-slate-400 break-all"
                title={cert.directorHashFull}
              >
                SHA-256: {compact ? cert.directorHashShort : cert.directorHashFull}
              </p>
            )}
          </div>
        </div>

        {/* Parte 2: Contratante / Cliente */}
        <div className="bg-white dark:bg-slate-900/70 border border-emerald-200/80 dark:border-emerald-900/50 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
              Contratante · Titular
            </span>
            {cert.hasSignature ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                Assinado
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 dark:text-amber-400">
                <Clock className="w-3 h-3 shrink-0" />
                Aguardando
              </span>
            )}
          </div>

          {cert.signatureImageUrl && (
            <div className="bg-[#FAF8F4] border border-slate-200 dark:border-[#1E2E47] rounded-md px-2.5 py-2">
              <img
                src={cert.signatureImageUrl}
                alt="Assinatura eletrônica do contratante"
                className={`${compact ? 'h-10' : 'h-12'} max-w-full object-contain`}
              />
            </div>
          )}

          <div className="space-y-0.5 text-[11px] text-slate-700 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">
              {cert.signerName || 'Contratante / Titular'}
            </p>
            {(cert.signerDocument || cert.signerEmail) && (
              <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {cert.signerDocument ? `Doc.: ${cert.signerDocument}` : ''}
                {cert.signerDocument && cert.signerEmail ? ' · ' : ''}
                {cert.signerEmail || ''}
              </p>
            )}
            {cert.signedAtIso && (
              <p className="font-mono text-[10px] text-emerald-800 dark:text-emerald-300 tabular-nums">
                {formatDateTimeBR(cert.signedAtIso)} · {cert.methodLabel}
              </p>
            )}
            {cert.hashFull && (
              <p
                className="font-mono text-[9.5px] text-slate-500 dark:text-slate-400 break-all"
                title={cert.hashFull}
              >
                SHA-256: {compact ? cert.hashShort : cert.hashFull}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-emerald-200/70 dark:border-emerald-900/40 text-[11px]">
        {cert.confirmedReadAtIso ? (
          <span className="inline-flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            Leitura confirmada em{' '}
            <span className="font-mono tabular-nums">{formatDateTimeBR(cert.confirmedReadAtIso)}</span>
          </span>
        ) : (
          <span className="text-emerald-800/85 dark:text-emerald-300/85">
            Validade jurídica eletrônica conforme Lei nº 14.063/2020 e MP nº 2.200-2/2001
          </span>
        )}

        {(() => {
          const safeSignedHref = getSafeHref(cert.signedFileUrl, { allowSafeDataUrl: true });
          if (!safeSignedHref) return null;
          return (
            <a
              href={safeSignedHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-900 dark:text-emerald-200 underline hover:opacity-80 whitespace-nowrap"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              Abrir arquivo assinado
              <ExternalLink className="w-3 h-3" />
            </a>
          );
        })()}
      </div>
    </div>
  );
};
