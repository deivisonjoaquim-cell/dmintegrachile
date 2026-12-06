import React, { useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Camera,
  Check,
  CheckCircle2,
  MapPin,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { Partner, UserRole } from '../../types/domain';
import { resolvePartnerTipo, sanitizePartnerImageUrl } from '../../utils/partnerHelpers';
import {
  buildPartnerValidationSeals,
  PARTNER_STUDIO_PORTRAIT_PRESETS,
  PRESET_VALIDATION_SEALS,
  resolvePartnerDisplayPhoto,
} from '../../utils/trustedPartnersShowcase';
import { OptimizedImage } from '../OptimizedImage';
import { MediaAssetPicker } from './MediaAssetPicker';

export interface PartnerValidationMediaModalProps {
  partner: Partner;
  role: UserRole;
  actorEmail?: string;
  saving?: boolean;
  onClose: () => void;
  onSave: (
    updated: Partner,
    options: { approveAndPublish?: boolean },
  ) => Promise<void>;
}

const MAX_SEALS = 6;

export const PartnerValidationMediaModal: React.FC<PartnerValidationMediaModalProps> = ({
  partner,
  role,
  actorEmail,
  saving = false,
  onClose,
  onSave,
}) => {
  const [fotoProfissionalUrl, setFotoProfissionalUrl] = useState(
    partner.fotoProfissionalUrl || '',
  );
  const [logoUrl, setLogoUrl] = useState(partner.logoUrl || '');
  const [selos, setSelos] = useState<string[]>(() => {
    if (Array.isArray(partner.selosValidacao) && partner.selosValidacao.length > 0) {
      return partner.selosValidacao.slice(0, MAX_SEALS);
    }
    return buildPartnerValidationSeals(partner, 'pt-BR').slice(0, MAX_SEALS);
  });
  const [customSeal, setCustomSeal] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const previewPartner: Partner = useMemo(
    () => ({
      ...partner,
      fotoProfissionalUrl: fotoProfissionalUrl.trim(),
      logoUrl: logoUrl.trim(),
      selosValidacao: selos,
    }),
    [partner, fotoProfissionalUrl, logoUrl, selos],
  );

  const resolvedPhoto = useMemo(
    () => resolvePartnerDisplayPhoto(previewPartner),
    [previewPartner],
  );
  const safeLogo = useMemo(() => sanitizePartnerImageUrl(logoUrl), [logoUrl]);
  const tipoLabel = resolvePartnerTipo(partner);

  const togglePresetSeal = (seal: string) => {
    setLocalError(null);
    setSelos((prev) => {
      if (prev.includes(seal)) {
        return prev.filter((item) => item !== seal);
      }
      if (prev.length >= MAX_SEALS) {
        setLocalError(`Máximo de ${MAX_SEALS} selos de validação por parceiro.`);
        return prev;
      }
      return [...prev, seal];
    });
  };

  const handleAddCustomSeal = () => {
    const clean = customSeal.trim().slice(0, 80);
    if (clean.length < 2) return;
    setLocalError(null);
    if (selos.includes(clean)) {
      setCustomSeal('');
      return;
    }
    if (selos.length >= MAX_SEALS) {
      setLocalError(`Remova um selo antes de adicionar outro (limite: ${MAX_SEALS}).`);
      return;
    }
    setSelos((prev) => [...prev, clean]);
    setCustomSeal('');
  };

  const handleSubmit = async (approveAndPublish: boolean) => {
    setLocalError(null);
    const cleanedSeals = selos
      .map((s) => s.trim().slice(0, 80))
      .filter((s) => s.length >= 2)
      .slice(0, MAX_SEALS);

    const updated: Partner = {
      ...partner,
      fotoProfissionalUrl: fotoProfissionalUrl.trim().slice(0, 800000),
      logoUrl: logoUrl.trim().slice(0, 800000),
      selosValidacao: cleanedSeals,
      ...(approveAndPublish
        ? {
            statusHomologacao: 'Ativo/Indicado' as const,
            recomendadoAosClientes: true,
          }
        : {}),
    };

    try {
      await onSave(updated, { approveAndPublish });
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Não foi possível salvar os selos e a foto.',
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Selos de validação e foto profissional de ${partner.nome}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 bg-[#070E1C] text-white flex items-center justify-between gap-4 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#E5C77B] inline-flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              Curadoria Pública · Selos &amp; Foto Profissional
            </p>
            <h2 className="font-display text-lg font-bold text-white truncate mt-0.5">
              {partner.nome}
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Fechar modal de selos e foto"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 dark:hover:bg-[#162238] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Controls */}
          <div className="lg:col-span-7 space-y-6">
            {/* 1. Selos de Validação */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Selos de Validação Exibidos na Vitrine ({selos.length}/{MAX_SEALS})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Controle quais credenciais aparecem no card público de /parceiros.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLocalError(null);
                    setSelos(
                      buildPartnerValidationSeals(
                        { ...partner, selosValidacao: [] },
                        'pt-BR',
                      ).slice(0, MAX_SEALS),
                    );
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0F3D91] dark:hover:text-[#60A5FA]"
                >
                  <RotateCcw className="w-3 h-3" />
                  Padrão
                </button>
              </div>

              {/* Active seals list */}
              <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E293B] min-h-[48px]">
                {selos.length === 0 ? (
                  <span className="text-xs text-slate-400">
                    Nenhum selo personalizado — a vitrine usará os selos padrão de curadoria.
                  </span>
                ) : (
                  selos.map((seal) => (
                    <span
                      key={seal}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white dark:bg-[#152036] border border-[#C9A86A]/60 text-xs font-semibold text-[#0B1628] dark:text-[#E5C77B]"
                    >
                      <BadgeCheck className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B] shrink-0" />
                      <span>{seal}</span>
                      <button
                        type="button"
                        onClick={() => setSelos((prev) => prev.filter((item) => item !== seal))}
                        aria-label={`Remover selo ${seal}`}
                        className="text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>

              {/* Add custom seal */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customSeal}
                  onChange={(e) => setCustomSeal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomSeal();
                    }
                  }}
                  maxLength={80}
                  placeholder="Adicionar selo personalizado (ex.: RH Especialista em TI Chile)"
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0F3D91]"
                />
                <button
                  type="button"
                  onClick={handleAddCustomSeal}
                  disabled={!customSeal.trim() || selos.length >= MAX_SEALS}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#070E1C] dark:bg-[#0F3D91] text-white text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar
                </button>
              </div>

              {/* Preset toggle grid */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Selos sugeridos (clique para ativar/desativar):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_VALIDATION_SEALS.map((preset) => {
                    const active = selos.includes(preset);
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => togglePresetSeal(preset)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                          active
                            ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#0F3D91]/10 dark:bg-[#0F3D91]/30 text-[#0F3D91] dark:text-[#93C5FD]'
                            : 'border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-300 hover:border-slate-400'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 2. Foto Profissional */}
            <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-[#1E293B]">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
                  Foto Profissional de Destaque
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Foto do consultor, sócio ou equipe exibida no topo do perfil público.
                </p>
              </div>

              <MediaAssetPicker
                label="Upload ou URL da foto profissional"
                value={fotoProfissionalUrl}
                onChange={setFotoProfissionalUrl}
                preset="equipe"
                role={role}
                actorEmail={actorEmail}
                compact
                hint="Recomendado: retrato profissional horizontal ou 4:3 (JPG, PNG ou WebP)."
              />

              {/* Studio presets */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#C9A86A]" />
                  Ou selecione um retrato editorial pronto do acervo:
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {PARTNER_STUDIO_PORTRAIT_PRESETS.map((preset) => {
                    const selected = fotoProfissionalUrl === preset.url;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setFotoProfissionalUrl(preset.url)}
                        title={preset.label}
                        className={`group rounded-lg overflow-hidden border text-left transition-all ${
                          selected
                            ? 'border-[#0F3D91] ring-2 ring-[#0F3D91]/40 dark:border-[#60A5FA]'
                            : 'border-slate-200 dark:border-[#24324A] hover:border-slate-400'
                        }`}
                      >
                        <div className="aspect-[4/3] bg-slate-900 overflow-hidden">
                          <img
                            src={preset.url}
                            alt={preset.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <p className="p-1 text-[10px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {preset.label.split(' ')[0]}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 3. Logo da Marca (opcional) */}
            <section className="space-y-2 pt-4 border-t border-slate-200 dark:border-[#1E293B]">
              <MediaAssetPicker
                label="Logo institucional da empresa (opcional)"
                value={logoUrl}
                onChange={setLogoUrl}
                preset="logo"
                role={role}
                actorEmail={actorEmail}
                compact
                hint="Exibido ao lado do nome quando o parceiro também possui foto profissional."
              />
            </section>
          </div>

          {/* Right Column: Live Public Preview */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Prévia ao Vivo · /parceiros
              </p>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {tipoLabel}
              </span>
            </div>

            <article className="bg-white dark:bg-[#0A1220] border border-slate-200 dark:border-[#24324A] rounded-2xl overflow-hidden shadow-md">
              <div className="relative aspect-[16/10] w-full bg-[#070E1C] overflow-hidden">
                <OptimizedImage
                  src={resolvedPhoto.url}
                  alt={partner.nome}
                  sizes="400px"
                  className={
                    resolvedPhoto.source === 'logo'
                      ? 'w-full h-full object-contain bg-white p-6'
                      : 'w-full h-full object-cover object-top'
                  }
                />
                {resolvedPhoto.source !== 'logo' && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#070E1C]/90 via-[#070E1C]/20 to-transparent"
                  />
                )}
                <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#070E1C]/85 border border-[#E5C77B]/40 text-[10px] font-mono font-semibold text-[#E5C77B]">
                    <BadgeCheck className="w-3 h-3" />
                    {selos[0] || 'Selo Curadoria D&M'}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#070E1C]/85 text-[10px] font-mono font-semibold text-white tabular-nums">
                    <Star className="w-3 h-3 fill-[#E5C77B] text-[#E5C77B]" />
                    {Number(partner.avaliacao || 5).toFixed(1)}
                  </span>
                </div>
              </div>

              <div className="p-4 space-y-3">
                <div className="flex items-center gap-2.5">
                  {safeLogo && (
                    <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0D1422] flex items-center justify-center overflow-hidden shrink-0">
                      <img
                        src={safeLogo}
                        alt={partner.nome}
                        className="max-w-full max-h-full object-contain p-1"
                      />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] truncate">
                      {partner.categoria} · {partner.pais}
                    </p>
                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                      {partner.nome}
                    </h4>
                  </div>
                </div>

                {partner.cidadeRegiao && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {partner.cidadeRegiao}
                  </p>
                )}

                {partner.descricaoPublica && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                    {partner.descricaoPublica}
                  </p>
                )}

                <div className="pt-2 border-t border-slate-100 dark:border-[#1E293B] flex flex-wrap gap-1.5">
                  {(selos.length > 0 ? selos : ['Selo Curadoria D&M']).map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#8C6D14] dark:text-[#E5C77B]"
                    >
                      <BadgeCheck className="w-3 h-3 shrink-0" />
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </article>

            {localError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200">
                {localError}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-[#0A111E] border-t border-slate-200 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#152036]"
          >
            Cancelar
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmit(false)}
              className="px-4 py-2 rounded-lg border border-[#070E1C] dark:border-white/30 bg-white dark:bg-[#111C30] text-xs font-semibold text-[#070E1C] dark:text-white hover:bg-slate-100 dark:hover:bg-[#192842] disabled:opacity-50"
            >
              {saving ? 'Salvando...' : 'Salvar Selos & Foto'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmit(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#146B43] hover:bg-[#115a38] text-white text-xs font-semibold disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {saving ? 'Publicando...' : 'Salvar e Aprovar na Vitrine'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
