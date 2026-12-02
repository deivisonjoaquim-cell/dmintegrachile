import React from 'react';
import type { SiteLocale } from '../utils/i18n';

export interface LanguageOption {
  locale: SiteLocale;
  shortCode: string;
  label: string;
  countryName: string;
}

export const SITE_LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    locale: 'pt-BR',
    shortCode: 'PT',
    label: 'Português (Brasil)',
    countryName: 'Brasil',
  },
  {
    locale: 'es-CL',
    shortCode: 'ES',
    label: 'Español (Chile)',
    countryName: 'Chile',
  },
];

export const CountryFlagIcon: React.FC<{ locale: SiteLocale; className?: string }> = ({
  locale,
  className = 'w-5 h-3.5',
}) => {
  if (locale === 'pt-BR') {
    return (
      <svg
        viewBox="0 0 28 20"
        aria-hidden="true"
        className={`${className} rounded-[2px] shrink-0 ring-1 ring-black/10 dark:ring-white/15`}
      >
        <rect width="28" height="20" fill="#009C3B" />
        <polygon points="14,2.2 25.4,10 14,17.8 2.6,10" fill="#FFDF00" />
        <circle cx="14" cy="10" r="4.5" fill="#002776" />
        <path
          d="M9.8 9.2 C12.4 8.2 15.8 8.7 18.3 10.6"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.05"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 28 20"
      aria-hidden="true"
      className={`${className} rounded-[2px] shrink-0 ring-1 ring-black/10 dark:ring-white/15`}
    >
      <rect width="28" height="10" fill="#FFFFFF" />
      <rect y="10" width="28" height="10" fill="#D52B1E" />
      <rect width="10" height="10" fill="#0039A6" />
      <polygon
        points="5,2.2 5.75,4.45 8.1,4.45 6.2,5.85 6.9,8.1 5,6.7 3.1,8.1 3.8,5.85 1.9,4.45 4.25,4.45"
        fill="#FFFFFF"
      />
    </svg>
  );
};

interface LanguageFlagSelectorProps {
  locale: SiteLocale;
  onChange: (next: SiteLocale) => void;
  variant?: 'header' | 'footer' | 'compact';
  testId?: string;
}

export const LanguageFlagSelector: React.FC<LanguageFlagSelectorProps> = ({
  locale,
  onChange,
  variant = 'header',
  testId,
}) => {
  const isFooter = variant === 'footer';

  const groupClass = isFooter
    ? 'inline-flex items-center rounded-lg border border-white/15 bg-white/[0.05] p-0.5 gap-0.5'
    : 'inline-flex items-center rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0D1422] p-0.5 gap-0.5 shrink-0';

  return (
    <div
      role="group"
      aria-label="Selecionar idioma do site"
      data-testid={testId}
      className={groupClass}
    >
      {SITE_LANGUAGE_OPTIONS.map((opt) => {
        const active = locale === opt.locale;
        const btnClass = isFooter
          ? active
            ? 'bg-white text-[#0B1628] shadow-xs'
            : 'text-slate-300 hover:text-white hover:bg-white/10 dark:hover:bg-[#162238]'
          : active
            ? 'bg-white dark:bg-[#1B2A44] text-[#0B1628] dark:text-white shadow-xs ring-1 ring-[#0F3D91]/20 dark:ring-[#60A5FA]/35'
            : 'text-[#4B5563] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#151F32]';

        return (
          <button
            key={opt.locale}
            type="button"
            onClick={() => onChange(opt.locale)}
            aria-pressed={active}
            aria-label={opt.label}
            title={opt.label}
            className={`inline-flex items-center gap-1.5 rounded-md transition-colors cursor-pointer ${
              variant === 'header' ? 'px-1.5 sm:px-2 py-1.5' : 'px-2.5 py-1.5'
            } ${btnClass}`}
          >
            <CountryFlagIcon locale={opt.locale} className="w-[17px] h-[12px] sm:w-[18px] sm:h-[13px]" />
            <span
              className={`text-[11px] font-bold tracking-wide leading-none ${
                variant === 'header' ? 'hidden sm:inline' : 'inline'
              }`}
            >
              {opt.shortCode}
            </span>
          </button>
        );
      })}
    </div>
  );
};
