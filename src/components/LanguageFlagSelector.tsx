import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { SiteLocale } from '../utils/i18n';

export interface LanguageOption {
  locale: SiteLocale;
  shortCode: string;
  label: string;
  nativeName: string;
  countryName: string;
}

export const SITE_LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    locale: 'pt-BR',
    shortCode: 'PT',
    label: 'Português (Brasil)',
    nativeName: 'Português',
    countryName: 'Brasil',
  },
  {
    locale: 'es-CL',
    shortCode: 'ES',
    label: 'Español (Chile)',
    nativeName: 'Español',
    countryName: 'Chile',
  },
  {
    locale: 'en-US',
    shortCode: 'EN',
    label: 'English (International)',
    nativeName: 'English',
    countryName: 'International',
  },
  {
    locale: 'fr-FR',
    shortCode: 'FR',
    label: 'Français',
    nativeName: 'Français',
    countryName: 'France',
  },
  {
    locale: 'it-IT',
    shortCode: 'IT',
    label: 'Italiano',
    nativeName: 'Italiano',
    countryName: 'Italia',
  },
];

export const CountryFlagIcon: React.FC<{ locale: SiteLocale; className?: string }> = ({
  locale,
  className = 'w-5 h-3.5',
}) => {
  const baseClass = `${className} rounded-[2px] shrink-0 ring-1 ring-black/10 dark:ring-white/15`;

  if (locale === 'pt-BR') {
    return (
      <svg viewBox="0 0 28 20" aria-hidden="true" className={baseClass}>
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

  if (locale === 'es-CL') {
    return (
      <svg viewBox="0 0 28 20" aria-hidden="true" className={baseClass}>
        <rect width="28" height="10" fill="#FFFFFF" />
        <rect y="10" width="28" height="10" fill="#D52B1E" />
        <rect width="10" height="10" fill="#0039A6" />
        <polygon
          points="5,2.2 5.75,4.45 8.1,4.45 6.2,5.85 6.9,8.1 5,6.7 3.1,8.1 3.8,5.85 1.9,4.45 4.25,4.45"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (locale === 'en-US') {
    return (
      <svg viewBox="0 0 28 20" aria-hidden="true" className={baseClass}>
        <rect width="28" height="20" fill="#FFFFFF" />
        <rect y="0" width="28" height="2.85" fill="#B22234" />
        <rect y="5.7" width="28" height="2.85" fill="#B22234" />
        <rect y="11.4" width="28" height="2.85" fill="#B22234" />
        <rect y="17.1" width="28" height="2.9" fill="#B22234" />
        <rect width="12.5" height="11.4" fill="#3C3B6E" />
        <circle cx="3" cy="3" r="0.8" fill="#FFFFFF" />
        <circle cx="6.2" cy="3" r="0.8" fill="#FFFFFF" />
        <circle cx="9.4" cy="3" r="0.8" fill="#FFFFFF" />
        <circle cx="4.6" cy="5.7" r="0.8" fill="#FFFFFF" />
        <circle cx="7.8" cy="5.7" r="0.8" fill="#FFFFFF" />
        <circle cx="3" cy="8.4" r="0.8" fill="#FFFFFF" />
        <circle cx="6.2" cy="8.4" r="0.8" fill="#FFFFFF" />
        <circle cx="9.4" cy="8.4" r="0.8" fill="#FFFFFF" />
      </svg>
    );
  }

  if (locale === 'fr-FR') {
    return (
      <svg viewBox="0 0 28 20" aria-hidden="true" className={baseClass}>
        <rect width="9.34" height="20" fill="#002395" />
        <rect x="9.34" width="9.33" height="20" fill="#FFFFFF" />
        <rect x="18.67" width="9.33" height="20" fill="#ED2939" />
      </svg>
    );
  }

  // it-IT
  return (
    <svg viewBox="0 0 28 20" aria-hidden="true" className={baseClass}>
      <rect width="9.34" height="20" fill="#009246" />
      <rect x="9.34" width="9.33" height="20" fill="#FFFFFF" />
      <rect x="18.67" width="9.33" height="20" fill="#CE2B37" />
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
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeOption =
    SITE_LANGUAGE_OPTIONS.find((opt) => opt.locale === locale) || SITE_LANGUAGE_OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (variant === 'compact') {
    return (
      <div
        role="group"
        aria-label="Selecionar idioma do site"
        data-testid={testId}
        className="inline-flex flex-wrap items-center rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0D1422] p-0.5 gap-0.5"
      >
        {SITE_LANGUAGE_OPTIONS.map((opt) => {
          const active = locale === opt.locale;
          return (
            <button
              key={opt.locale}
              type="button"
              onClick={() => onChange(opt.locale)}
              aria-pressed={active}
              aria-label={opt.label}
              title={opt.label}
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-white dark:bg-[#1B2A44] text-[#0B1628] dark:text-white shadow-xs ring-1 ring-[#0F3D91]/20 dark:ring-[#E5C77B]/40'
                  : 'text-[#4B5563] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#151F32]'
              }`}
            >
              <CountryFlagIcon locale={opt.locale} className="w-[17px] h-[12px]" />
              <span className="text-[11px] font-bold tracking-wide leading-none">
                {opt.shortCode}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  const isFooter = variant === 'footer';

  const triggerClass = isFooter
    ? 'inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0'
    : 'inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-[#0D1422] hover:bg-slate-100 dark:hover:bg-[#152036] text-[#0B1628] dark:text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0';

  const menuClass = isFooter
    ? 'absolute right-0 bottom-full mb-2 w-52 rounded-xl border border-white/15 bg-[#0A111F] p-1.5 shadow-2xl z-50'
    : 'absolute right-0 top-full mt-2 w-56 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-1.5 shadow-[0_18px_42px_rgba(7,11,18,0.32)] z-50';

  return (
    <div ref={containerRef} className="relative inline-flex" data-testid={testId}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Idioma: ${activeOption.label}`}
        title={activeOption.label}
        className={triggerClass}
      >
        <CountryFlagIcon locale={activeOption.locale} className="w-[18px] h-[13px]" />
        <span className="text-[11.5px] font-bold tracking-wide leading-none">
          {activeOption.shortCode}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 opacity-70 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Selecionar idioma do site"
          className={menuClass}
        >
          {SITE_LANGUAGE_OPTIONS.map((opt) => {
            const active = locale === opt.locale;
            const itemClass = isFooter
              ? active
                ? 'bg-white/12 text-white'
                : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
              : active
                ? 'bg-slate-100 dark:bg-[#16233B] text-[#0B1628] dark:text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#131E33] hover:text-[#0B1628] dark:hover:text-white';

            return (
              <li key={opt.locale} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.locale);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${itemClass}`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <CountryFlagIcon locale={opt.locale} className="w-[19px] h-[14px]" />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold leading-tight truncate">
                        {opt.nativeName}
                      </span>
                      <span className="block text-[10.5px] text-slate-500 dark:text-slate-400 leading-tight truncate">
                        {opt.countryName}
                      </span>
                    </span>
                  </span>
                  {active ? (
                    <Check
                      className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C77B] shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="font-mono text-[10px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                      {opt.shortCode}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
