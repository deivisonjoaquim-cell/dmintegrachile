import React from 'react';
import { BadgeCheck, Globe, Mail, MapPin, MessageSquare, Star } from 'lucide-react';
import type { Partner } from '../../../types/domain';
import {
  isPartnerPublishedPublicly,
  normalizePartnerExternalUrl,
  resolvePartnerTipo,
} from '../../../utils/partnerHelpers';
import { buildPartnerValidationSeals } from '../../../utils/trustedPartnersShowcase';
import { PartnerAvatar } from './PartnerAvatar';

export interface PartnerVitrinePreviewProps {
  partner: Partial<Partner>;
}

export const PartnerVitrinePreview: React.FC<PartnerVitrinePreviewProps> = ({ partner }) => {
  const nome = partner.nome?.trim() || 'Nome do Parceiro';
  const categoria = partner.categoria || 'Outro';
  const pais = partner.pais || 'Chile';
  const tipo = resolvePartnerTipo({
    categoria,
    tipoParceiro: partner.tipoParceiro,
  } as Partner);

  const published = isPartnerPublishedPublicly({
    statusHomologacao: partner.statusHomologacao || 'Ativo/Indicado',
    recomendadoAosClientes: Boolean(partner.recomendadoAosClientes),
  } as Partner);

  const rating = Math.min(5, Math.max(1, Number(partner.avaliacao || 5)));
  const seals =
    Array.isArray(partner.selosValidacao) && partner.selosValidacao.length > 0
      ? partner.selosValidacao.slice(0, 4)
      : buildPartnerValidationSeals({ categoria, pais, avaliacao: rating }, 'pt-BR').slice(0, 3);

  const hasWhatsapp = String(partner.whatsapp || '').replace(/\D/g, '').length >= 8;
  const hasEmail = Boolean(partner.email?.trim());
  const hasSite = Boolean(normalizePartnerExternalUrl(partner.siteInstagram));

  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#24324A] bg-slate-50/70 dark:bg-[#08101D] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          Prévia na Vitrine Pública (/parceiros)
        </span>
        <span
          className={`font-semibold ${
            published
              ? 'text-[#146B43] dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {published ? 'Visível para clientes' : 'Oculto (rascunho interno)'}
        </span>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D1422] p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <PartnerAvatar
              name={nome}
              fotoProfissionalUrl={partner.fotoProfissionalUrl}
              logoUrl={partner.logoUrl}
              size="md"
            />
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {tipo} · {categoria}
              </p>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                {nome}
              </h4>
              <p className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {pais}
                  {partner.cidadeRegiao ? ` · ${partner.cidadeRegiao}` : ''}
                </span>
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums shrink-0">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
            {rating.toFixed(1)}
          </span>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
          {partner.descricaoPublica?.trim() ||
            'Adicione uma descrição pública clara para apresentar este parceiro aos clientes.'}
        </p>

        {seals.length > 0 && (
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium text-[#8C6D14] dark:text-[#E5C77B]">
            {seals.map((seal) => (
              <span key={seal} className="inline-flex items-center gap-1">
                <BadgeCheck className="w-3 h-3 shrink-0" />
                {seal}
              </span>
            ))}
          </div>
        )}

        <div className="pt-2.5 border-t border-slate-100 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-500 dark:text-slate-400">
            Contratação direta · Comissões internas ocultas
          </span>
          <div className="inline-flex items-center gap-2.5 font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
            {hasWhatsapp && (
              <span className="inline-flex items-center gap-1 text-[#146B43] dark:text-emerald-400">
                <MessageSquare className="w-3 h-3" />
                WhatsApp
              </span>
            )}
            {hasEmail && (
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3 h-3" />
                E-mail
              </span>
            )}
            {hasSite && (
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3 h-3" />
                Site
              </span>
            )}
            {!hasWhatsapp && !hasEmail && !hasSite && (
              <span className="text-amber-700 dark:text-amber-300">Sem canal público</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
