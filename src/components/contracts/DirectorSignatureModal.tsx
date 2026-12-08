import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, PenTool, ShieldCheck, Trash2, Type, X } from 'lucide-react';
import type { EmpresaConfig } from '../../types/domain';
import { BrandRibbon } from '../BrandLogo';
import { SignaturePadCanvas } from './SignaturePadCanvas';
import {
  DEFAULT_CONTRATADO_PF_CARGO,
  DEFAULT_CONTRATADO_PF_NOME,
  renderTypedSignatureToDataUrl,
  resolveDirectorIdentity,
  TYPED_SIGNATURE_STYLES,
  validateAndNormalizeSignatureDataUrl,
  type TypedSignatureStyleId,
} from '../../utils/contractSignature';
import { saveEmpresaConfigAdmin } from '../../services/firestoreService';
import { translateAppError } from '../../services/errorService';

export interface DirectorSignatureModalProps {
  open: boolean;
  onClose: () => void;
  empresa: EmpresaConfig;
  /**
   * When true (default), persists immediately to Firestore (`config/empresa`).
   * Set to false when embedded inside a larger settings form that saves via parent.
   */
  persistImmediately?: boolean;
  /** Optional custom heading/subtitle when triggered from a specific document */
  contextDocTitle?: string;
  onSaved?: (nextEmpresa: EmpresaConfig) => Promise<void> | void;
}

export const DirectorSignatureModal: React.FC<DirectorSignatureModalProps> = ({
  open,
  onClose,
  empresa,
  persistImmediately = true,
  contextDocTitle,
  onSaved,
}) => {
  const initialIdentity = useMemo(() => resolveDirectorIdentity(empresa), [empresa]);

  const [mode, setMode] = useState<'desenhar' | 'digitar'>(
    initialIdentity.signatureMethod === 'tipografica' ? 'digitar' : 'desenhar',
  );
  const [nome, setNome] = useState(initialIdentity.nome);
  const [cargo, setCargo] = useState(initialIdentity.cargo);
  const [documento, setDocumento] = useState(initialIdentity.documento);
  const [email, setEmail] = useState(initialIdentity.email);
  const [drawnDataUrl, setDrawnDataUrl] = useState<string | null>(initialIdentity.signatureDataUrl || null);
  const [typedStyle, setTypedStyle] = useState<TypedSignatureStyleId>('classica');
  const [typedInk, setTypedInk] = useState<'#0B1F33' | '#0F3D91'>('#0B1F33');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const id = resolveDirectorIdentity(empresa);
    setNome(id.nome);
    setCargo(id.cargo);
    setDocumento(id.documento);
    setEmail(id.email);
    setDrawnDataUrl(id.signatureDataUrl || null);
    setMode(id.signatureMethod === 'tipografica' ? 'digitar' : 'desenhar');
    setErrorMsg(null);
  }, [open, empresa]);

  const selectedTypedStyleObj = useMemo(
    () => TYPED_SIGNATURE_STYLES.find((s) => s.id === typedStyle) || TYPED_SIGNATURE_STYLES[0],
    [typedStyle],
  );

  if (!open) return null;

  const handleSave = async () => {
    setErrorMsg(null);
    const cleanNome = nome.trim();
    const cleanCargo = cargo.trim() || DEFAULT_CONTRATADO_PF_CARGO;
    const cleanDoc = documento.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanNome.length < 3) {
      setErrorMsg('Informe o nome completo do Contratado / Representante (mínimo 3 caracteres).');
      return;
    }

    let finalDataUrl = '';
    const metodo: 'desenhada' | 'tipografica' = mode === 'desenhar' ? 'desenhada' : 'tipografica';

    if (mode === 'desenhar') {
      const check = validateAndNormalizeSignatureDataUrl(drawnDataUrl || '');
      if (!check.valid) {
        setErrorMsg(
          check.error || 'Desenhe sua assinatura no quadro acima ou alterne para o modo Tipográfica.',
        );
        return;
      }
      finalDataUrl = check.dataUrl;
    } else {
      const rendered = renderTypedSignatureToDataUrl(cleanNome, typedStyle, typedInk);
      const check = validateAndNormalizeSignatureDataUrl(rendered);
      if (!check.valid) {
        setErrorMsg(check.error || 'Não foi possível gerar a assinatura tipográfica.');
        return;
      }
      finalDataUrl = check.dataUrl;
    }

    const nowIso = new Date().toISOString();
    const nextEmpresa: EmpresaConfig = {
      ...empresa,
      diretorTecnicoNome: cleanNome,
      diretorTecnicoCargo: cleanCargo,
      diretorTecnicoDocumento: cleanDoc || undefined,
      diretorTecnicoEmail: cleanEmail || undefined,
      diretorTecnicoAssinaturaDataUrl: finalDataUrl,
      diretorTecnicoAssinaturaMetodo: metodo,
      diretorTecnicoAssinaturaAtualizadaEm: nowIso,
    };

    setSaving(true);
    try {
      if (persistImmediately) {
        await saveEmpresaConfigAdmin(nextEmpresa, empresa);
      }
      if (onSaved) {
        await onSaved(nextEmpresa);
      }
      onClose();
    } catch (err) {
      const friendly = translateAppError(err, { source: 'assinatura-diretor' });
      setErrorMsg(`${friendly.title}: ${friendly.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleClearSavedSignature = async () => {
    const nextEmpresa: EmpresaConfig = {
      ...empresa,
      diretorTecnicoAssinaturaDataUrl: '',
      diretorTecnicoAssinaturaAtualizadaEm: new Date().toISOString(),
    };
    setSaving(true);
    setErrorMsg(null);
    try {
      if (persistImmediately) {
        await saveEmpresaConfigAdmin(nextEmpresa, empresa);
      }
      setDrawnDataUrl(null);
      if (onSaved) {
        await onSaved(nextEmpresa);
      }
    } catch (err) {
      const friendly = translateAppError(err, { source: 'assinatura-diretor-limpar' });
      setErrorMsg(`${friendly.title}: ${friendly.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#071422]/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="director-signature-modal-title"
    >
      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <BrandRibbon className="h-[3px] w-full shrink-0" />

        {/* Header */}
        <div className="px-5 py-4 bg-[#0B1F33] text-white flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wide text-[#E5C76B]">
              Assinatura Oficial Bilateral · Contratado (Pessoa Física)
            </p>
            <h3
              id="director-signature-modal-title"
              className="font-display text-base sm:text-lg font-bold text-white mt-0.5"
            >
              Assinatura Oficial do Contratado / Representante (PF)
            </h3>
            <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
              {contextDocTitle
                ? `Configure sua assinatura para aplicar imediatamente em "${contextDocTitle}" e nos demais contratos e laudos.`
                : 'Utilizada automaticamente nos contratos, recibos, procurações, termos oficiais e relatórios PDF emitidos pela consultoria.'}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Fechar janela de assinatura do Contratado"
            className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 dark:hover:bg-[#162238] hover:text-white disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs font-medium text-red-800 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          {/* Identificação do Contratado (Pessoa Física) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B]">
            <div>
              <label
                htmlFor="dir-sig-nome"
                className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Nome Completo do Contratado / Representante (PF) *
              </label>
              <input
                id="dir-sig-nome"
                type="text"
                value={nome}
                disabled={saving}
                onChange={(e) => setNome(e.target.value)}
                placeholder={DEFAULT_CONTRATADO_PF_NOME}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] text-xs font-semibold text-[#070E1C] dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="dir-sig-cargo"
                className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Qualificação / Cargo Oficial *
              </label>
              <input
                id="dir-sig-cargo"
                type="text"
                value={cargo}
                disabled={saving}
                onChange={(e) => setCargo(e.target.value)}
                placeholder={DEFAULT_CONTRATADO_PF_CARGO}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] text-xs text-[#070E1C] dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="dir-sig-doc"
                className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                CPF / RUN / Registro Profissional (Opcional)
              </label>
              <input
                id="dir-sig-doc"
                type="text"
                value={documento}
                disabled={saving}
                onChange={(e) => setDocumento(e.target.value)}
                placeholder="000.000.000-00"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] text-xs font-mono text-[#070E1C] dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="dir-sig-email"
                className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                E-mail Institucional (Auditoria SHA-256)
              </label>
              <input
                id="dir-sig-email"
                type="email"
                value={email}
                disabled={saving}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contato@dmintegrachile.com"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] text-xs font-mono text-[#070E1C] dark:text-white"
              />
            </div>
          </div>

          {/* Seletor Desenhar / Tipográfica */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#070E1C] dark:text-white">
                Traço da Assinatura Oficial
              </p>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-[#132035] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('desenhar');
                    setErrorMsg(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    mode === 'desenhar'
                      ? 'bg-white dark:bg-[#0D1422] text-[#070E1C] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" />
                  Desenhar à Mão
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('digitar');
                    setErrorMsg(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    mode === 'digitar'
                      ? 'bg-white dark:bg-[#0D1422] text-[#070E1C] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" />
                  Assinatura Tipográfica
                </button>
              </div>
            </div>

            {mode === 'desenhar' ? (
              <div className="space-y-2">
                <SignaturePadCanvas
                  disabled={saving}
                  initialDataUrl={drawnDataUrl || undefined}
                  hideSaveButton
                  onChange={(url) => {
                    setDrawnDataUrl(url);
                    if (url) setErrorMsg(null);
                  }}
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Desenhe com mouse, trackpad, caneta stylus ou toque na tela. A imagem é otimizada em alta nitidez para impressão A4 e PDF.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Escolha o estilo caligráfico e a tinta
                  </span>
                  <div className="inline-flex items-center gap-1.5">
                    {(
                      [
                        { id: '#0B1F33', label: 'Preto Executivo' },
                        { id: '#0F3D91', label: 'Azul Caneta' },
                      ] as const
                    ).map((ink) => (
                      <button
                        key={ink.id}
                        type="button"
                        onClick={() => setTypedInk(ink.id)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold border ${
                          typedInk === ink.id
                            ? 'bg-[#0B1F33] text-white border-[#0B1F33]'
                            : 'bg-white dark:bg-[#111B2E] text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {ink.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {TYPED_SIGNATURE_STYLES.map((st) => {
                    const active = typedStyle === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setTypedStyle(st.id)}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          active
                            ? 'border-[#0F3D91] bg-[#0F3D91]/5 dark:bg-[#0F3D91]/15'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111B2E] hover:border-slate-400'
                        }`}
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {st.label}
                        </p>
                        <p
                          className="text-xl truncate mt-1.5"
                          style={{
                            fontFamily: st.cssFontFamily,
                            fontStyle: st.fontStyle,
                            color: typedInk,
                          }}
                        >
                          {nome.trim() || 'Deivison Joaquim'}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Preview institucional do bloco de assinatura */}
                <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1422] px-5 py-5 text-center space-y-1.5">
                  <p
                    className="text-3xl sm:text-4xl leading-snug break-words"
                    style={{
                      fontFamily: selectedTypedStyleObj.cssFontFamily,
                      fontStyle: selectedTypedStyleObj.fontStyle,
                      color: typedInk,
                    }}
                  >
                    {nome.trim() || 'Informe seu nome completo acima'}
                  </p>
                  <div className="mx-auto max-w-[280px] border-t border-slate-400 pt-1.5">
                    <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100">{nome.trim() || DEFAULT_CONTRATADO_PF_NOME}</p>
                    <p className="text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C76B]">
                      {cargo.trim() || DEFAULT_CONTRATADO_PF_CARGO}
                    </p>
                    {documento.trim() && (
                      <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">{documento.trim()}</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B] text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              Cada documento assinado pelo Contratado (PF) recebe registro dedicado de data/hora, qualificação e selo criptográfico <strong>SHA-256</strong> independente (Lei nº 14.063/2020 e MP nº 2.200-2/2001).
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div>
            {initialIdentity.isConfigured && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleClearSavedSignature()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remover assinatura salva
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] text-xs font-semibold text-[#070E1C] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1F33] dark:bg-[#0F3D91] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#E5C76B] dark:text-white" />
              {saving ? 'Salvando assinatura...' : 'Salvar Assinatura do Contratado (PF)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
