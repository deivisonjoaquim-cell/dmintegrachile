import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Lock,
  MessageCircle,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { submitDiagnosticLeadPublic } from '../../services/firestoreService';
import type { LeadMagnetDossierPayload } from '../../utils/breakthroughToolsEngine';
import { trackFunnelEvent } from '../../utils/analyticsTracker';
import { buildWhatsAppUrl } from '../../utils/formatters';
import { downloadLeadMagnetDossierPdf } from '../../utils/leadMagnetPdf';
import type { ToolRegisteredProfile } from '../../utils/toolsAccessGate';

interface LeadMagnetPdfModalProps {
  open: boolean;
  dossier: LeadMagnetDossierPayload | null;
  initialRegistrant?: ToolRegisteredProfile | null;
  onClose: () => void;
  onNavigate: (path: string) => void;
}

function isRegistrantComplete(reg?: ToolRegisteredProfile | null): boolean {
  if (!reg) return false;
  const nameOk = (reg.nome || '').trim().length >= 2;
  const phoneOk = (reg.whatsapp || '').replace(/\D/g, '').length >= 8;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((reg.email || '').trim());
  return nameOk && phoneOk && emailOk;
}

export const LeadMagnetPdfModal: React.FC<LeadMagnetPdfModalProps> = ({
  open,
  dossier,
  initialRegistrant,
  onClose,
  onNavigate,
}) => {
  const { empresa } = useApp();
  const { locale, isEsCL } = useLanguage();

  const [nome, setNome] = useState(initialRegistrant?.nome || '');
  const [whatsapp, setWhatsapp] = useState(initialRegistrant?.whatsapp || '');
  const [email, setEmail] = useState(initialRegistrant?.email || '');
  const [cidadeUf, setCidadeUf] = useState(initialRegistrant?.cidadeUf || '');
  const [lgpdAceito, setLgpdAceito] = useState(true);
  const [editingDetails, setEditingDetails] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [completedProtocol, setCompletedProtocol] = useState<string | null>(null);

  const hasQuickProfile = isRegistrantComplete(initialRegistrant);

  useEffect(() => {
    if (!open) return;
    setCompletedProtocol(null);
    setErrorMsg('');
    setEditingDetails(false);
    if (initialRegistrant) {
      setNome(initialRegistrant.nome || '');
      setWhatsapp(initialRegistrant.whatsapp || '');
      setEmail(initialRegistrant.email || '');
      setCidadeUf(initialRegistrant.cidadeUf || '');
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, initialRegistrant, dossier, onClose]);

  if (!open || !dossier) return null;

  const generateProtocolCode = () => {
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `DM-SIM-${new Date().getFullYear()}-${suffix}`;
  };

  const executePdfGeneration = async (params: {
    cleanName: string;
    cleanPhone: string;
    cleanEmail: string;
    cleanCity: string;
  }) => {
    setSubmitting(true);
    setErrorMsg('');
    const protocolCode = generateProtocolCode();

    try {
      const nowIso = new Date().toISOString();
      const notesBody = [
        `[CAPTAÇÃO VIA FERRAMENTA GRATUITA · ${dossier.toolTitle}]`,
        `Protocolo do Dossiê: ${protocolCode}`,
        `Resumo: ${dossier.headline}`,
        ...dossier.kpis.map((k) => `• ${k.label}: ${k.value}${k.sublabel ? ` (${k.sublabel})` : ''}`),
        dossier.consultantNotesSummary,
      ]
        .join('\n')
        .slice(0, 5800);

      // Persist qualified lead directly to Firestore CRM (never blocks PDF delivery if offline/preview)
      try {
        await submitDiagnosticLeadPublic({
          nome: params.cleanName,
          whatsapp: params.cleanPhone,
          email: params.cleanEmail,
          cidadeUf: params.cleanCity || 'Brasil',
          origem: 'Site',
          interesse: `Dossiê PDF · ${dossier.toolTitle}`,
          subcategoriaSugerida: dossier.recommendedRoute || 'Residência Temporária Mercosul',
          notaViabilidade:
            typeof dossier.viabilityScore === 'number' ? dossier.viabilityScore : undefined,
          temperatura: dossier.leadTemperature,
          flagsRisco: dossier.riskFlags || [],
          statusConclusao: 'Concluído',
          utmSource: 'ferramentas_gratuitas',
          utmMedium: 'lead_magnet_pdf',
          utmCampaign: dossier.toolId,
          prioridade: dossier.leadTemperature === 'Quente' ? 'Alta' : 'Média',
          notas: notesBody,
          lgpdAceito: true,
          lgpdVersao: '1.0',
          lgpdData: nowIso,
        });
      } catch {
        // Non-blocking fallback so the prospect still receives their executive PDF immediately
      }

      downloadLeadMagnetDossierPdf({
        empresa,
        prospect: {
          nome: params.cleanName,
          whatsapp: params.cleanPhone,
          email: params.cleanEmail,
          cidadeUf: params.cleanCity || undefined,
        },
        dossier,
        protocolCode,
      });

      setCompletedProtocol(protocolCode);
      trackFunnelEvent('tool_pdf_export', {
        tool_id: dossier.toolId,
        source_surface: 'pdf_modal',
        locale,
      });
    } catch {
      setErrorMsg(
        isEsCL
          ? 'No pudimos generar el PDF en este momento. Intenta nuevamente.'
          : 'Não foi possível gerar o PDF neste momento. Tente novamente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = nome.trim();
    const cleanPhone = whatsapp.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setErrorMsg(isEsCL ? 'Ingresa tu nombre completo.' : 'Informe seu nome completo.');
      return;
    }
    if (cleanPhone.replace(/\D/g, '').length < 8) {
      setErrorMsg(
        isEsCL ? 'Ingresa un WhatsApp válido con código.' : 'Informe um WhatsApp válido com DDD.',
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg(isEsCL ? 'Ingresa un correo electrónico válido.' : 'Informe um e-mail válido.');
      return;
    }
    if (!lgpdAceito) {
      setErrorMsg(
        isEsCL
          ? 'Confirma la autorización de privacidad para emitir tu dossier.'
          : 'Confirme o consentimento LGPD para emitir seu dossiê personalizado.',
      );
      return;
    }

    await executePdfGeneration({
      cleanName,
      cleanPhone,
      cleanEmail,
      cleanCity: cidadeUf.trim(),
    });
  };

  const handleRedownload = () => {
    if (!completedProtocol) return;
    downloadLeadMagnetDossierPdf({
      empresa,
      prospect: {
        nome: nome.trim(),
        whatsapp: whatsapp.trim(),
        email: email.trim(),
        cidadeUf: cidadeUf.trim() || undefined,
      },
      dossier,
      protocolCode: completedProtocol,
    });
  };

  const handleResetAndClose = () => {
    setCompletedProtocol(null);
    setErrorMsg('');
    setEditingDetails(false);
    onClose();
  };

  const showQuickMode = hasQuickProfile && !editingDetails;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#070B12]/75 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-magnet-modal-title"
      data-testid="lead-magnet-pdf-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleResetAndClose();
      }}
    >
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E2E47] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Top Navy Header */}
        <div className="bg-[#070E1C] text-white px-6 py-5 flex items-start justify-between gap-4 border-b border-[#C9A86A]/35 shrink-0">
          <div className="space-y-1">
            <p className="text-[11px] font-mono font-semibold text-[#E5C77B] uppercase tracking-[0.08em]">
              {isEsCL ? 'Dossier Ejecutivo Personalizado · PDF' : 'Dossiê Executivo Personalizado · PDF'}
            </p>
            <h3 id="lead-magnet-modal-title" className="font-display text-lg sm:text-xl font-bold leading-snug">
              {completedProtocol
                ? isEsCL
                  ? '¡Tu dossier PDF fue descargado con éxito!'
                  : 'Seu Dossiê PDF foi gerado e baixado!'
                : isEsCL
                  ? `Descargar resumen PDF: ${dossier.toolTitle}`
                  : `Baixar dossiê PDF: ${dossier.toolTitle}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label={isEsCL ? 'Cerrar ventana' : 'Fechar janela'}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {completedProtocol ? (
            <div className="space-y-5" data-testid="lead-magnet-success">
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/75 dark:bg-emerald-950/35 p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <p className="font-bold text-emerald-950 dark:text-emerald-200">
                    {isEsCL ? 'Protocolo registrado:' : 'Protocolo registrado:'}{' '}
                    <span className="font-mono">{completedProtocol}</span>
                  </p>
                  <p className="text-emerald-900/90 dark:text-emerald-200/90 leading-relaxed">
                    {isEsCL
                      ? 'Guardamos tu simulación para que nuestro equipo pueda ayudarte más rápido cuando desees avanzar.'
                      : 'Nossa consultoria recebeu os dados da sua simulação. Agora você pode compartilhar o PDF com sua família ou conversar direto com um especialista.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={buildWhatsAppUrl(
                    empresa.whatsapp,
                    `${dossier.whatsappSummary}\n• Protocolo do Dossiê PDF: ${completedProtocol}`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackFunnelEvent('whatsapp_cta_click', {
                      tool_id: dossier.toolId,
                      source_surface: 'pdf_modal_success',
                      locale,
                    });
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-xs sm:text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  {isEsCL ? 'Validar por WhatsApp ahora' : 'Validar no WhatsApp agora'}
                </a>
                <button
                  type="button"
                  onClick={handleRedownload}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-xs font-semibold border border-[#D1D5DB] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44] transition-colors whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  {isEsCL ? 'Descargar PDF otra vez' : 'Baixar PDF novamente'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  handleResetAndClose();
                  onNavigate('/diagnostico');
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
              >
                {isEsCL ? 'Avanzar al Diagnóstico Completo Gratuito' : 'Avançar para o Diagnóstico Completo Gratuito'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Preview of what's inside the PDF */}
              <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#F8FAFC] dark:bg-[#0A111E] p-4 space-y-2.5">
                <p className="text-xs font-semibold text-[#0B1628] dark:text-white flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C77B]" />
                  {isEsCL ? 'Qué incluye tu dossier PDF:' : 'O que vai pronto no seu Dossiê PDF:'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {dossier.kpis.slice(0, 3).map((kpi) => (
                    <div
                      key={kpi.label}
                      className="rounded-lg bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E2E47] p-2.5"
                    >
                      <p className="text-[10px] text-[#64748B] dark:text-slate-400 leading-tight">{kpi.label}</p>
                      <p className="font-mono text-xs font-bold text-[#0B1628] dark:text-white tabular-nums mt-0.5 leading-snug">
                        {kpi.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {showQuickMode ? (
                <div
                  data-testid="lead-magnet-quick-download"
                  className="rounded-xl border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/60 dark:bg-emerald-950/25 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <UserCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0B1628] dark:text-white">
                          {isEsCL ? 'Emisión en 1 clic con tu registro activo' : 'Emissão em 1 clique com seu cadastro ativo'}
                        </p>
                        <p className="text-xs text-[#4B5563] dark:text-slate-300 mt-0.5 truncate">
                          {nome} · {whatsapp} · {email}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingDetails(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
                    >
                      <Edit3 className="w-3 h-3" />
                      {isEsCL ? 'Editar' : 'Editar dados'}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2 space-y-1">
                      <label htmlFor="lm-nome" className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200">
                        {isEsCL ? 'Tu nombre completo *' : 'Seu nome completo *'}
                      </label>
                      <input
                        id="lm-nome"
                        type="text"
                        required
                        value={nome}
                        onChange={(e) => setNome(e.target.value)}
                        placeholder={isEsCL ? 'Ej.: Mariana Silva' : 'Ex.: Mariana Silva'}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="lm-whatsapp" className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200">
                        WhatsApp (com DDD) *
                      </label>
                      <input
                        id="lm-whatsapp"
                        type="tel"
                        required
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="+55 (11) 99999-9999"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="lm-email" className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200">
                        E-mail *
                      </label>
                      <input
                        id="lm-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="voce@email.com"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white"
                      />
                    </div>

                    <div className="sm:col-span-2 space-y-1">
                      <label htmlFor="lm-cidade" className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200">
                        {isEsCL ? 'Ciudad / Estado actual (opcional)' : 'Sua cidade / estado atual (opcional)'}
                      </label>
                      <input
                        id="lm-cidade"
                        type="text"
                        value={cidadeUf}
                        onChange={(e) => setCidadeUf(e.target.value)}
                        placeholder="Ex.: São Paulo - SP"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-[#4B5563] dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lgpdAceito}
                      onChange={(e) => setLgpdAceito(e.target.checked)}
                      className="mt-0.5 rounded accent-[#0F3D91]"
                    />
                    <span className="leading-relaxed">
                      {isEsCL
                        ? 'Autorizo el uso de mis datos para generar mi dossier PDF y recibir orientación migratoria de D&M Integra Chile (LGPD).'
                        : 'Autorizo o uso dos meus dados conforme a LGPD para emitir este dossiê PDF e receber orientação sem compromisso da D&M Integra Chile.'}
                    </span>
                  </label>
                </>
              )}

              {errorMsg && (
                <p className="text-xs font-semibold text-rose-700 dark:text-rose-400" role="alert">
                  {errorMsg}
                </p>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="lead-magnet-submit-btn"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] disabled:opacity-60 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  {submitting
                    ? isEsCL
                      ? 'Generando tu dossier PDF...'
                      : 'Gerando seu Dossiê PDF...'
                    : showQuickMode
                      ? isEsCL
                        ? 'Descargar Dossier PDF Ahora (1 clic)'
                        : 'Baixar Dossiê PDF Agora (1 clique)'
                      : isEsCL
                        ? 'Generar y Descargar Dossier PDF Gratis'
                        : 'Gerar e Baixar Meu Dossiê PDF Grátis'}
                </button>
                <p className="text-[11px] text-center text-[#64748B] dark:text-slate-400 flex items-center justify-center gap-1.5">
                  <Lock className="w-3 h-3" />
                  {isEsCL
                    ? 'Descarga inmediata en PDF · Sigilo total · Sin spam'
                    : 'Download instantâneo em PDF · Sigilo total · Sem spam'}
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
