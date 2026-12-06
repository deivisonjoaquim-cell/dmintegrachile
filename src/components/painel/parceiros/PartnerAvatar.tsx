import React, { useState } from 'react';
import { sanitizePartnerImageUrl } from '../../../utils/partnerHelpers';

export interface PartnerAvatarProps {
  name: string;
  fotoProfissionalUrl?: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<PartnerAvatarProps['size']>, string> = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
};

function computeInitials(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const PartnerAvatar: React.FC<PartnerAvatarProps> = ({
  name,
  fotoProfissionalUrl,
  logoUrl,
  size = 'sm',
}) => {
  const safePhoto = sanitizePartnerImageUrl(fotoProfissionalUrl);
  const safeLogo = sanitizePartnerImageUrl(logoUrl);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const showPhoto = Boolean(safePhoto && !photoFailed);
  const showLogo = Boolean(!showPhoto && safeLogo && !logoFailed);

  return (
    <div
      className={`${SIZE_CLASSES[size]} rounded-lg border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#111C30] flex items-center justify-center overflow-hidden shrink-0 select-none`}
    >
      {showPhoto && safePhoto ? (
        <img
          src={safePhoto}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setPhotoFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : showLogo && safeLogo ? (
        <img
          src={safeLogo}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setLogoFailed(true)}
          className="max-w-full max-h-full object-contain p-1"
        />
      ) : (
        <span className="font-semibold text-[#0F3D91] dark:text-[#93C5FD] tracking-tight">
          {computeInitials(name)}
        </span>
      )}
    </div>
  );
};
