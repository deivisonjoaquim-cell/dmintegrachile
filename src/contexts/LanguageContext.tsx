import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  isSupportedSiteLocale,
  pickLocaleCopy,
  resolveSiteLocale,
  SITE_TRANSLATIONS,
  SUPPORTED_SITE_LOCALES,
  translateSeedText,
  type SiteLocale,
  type SiteTranslations,
} from '../utils/i18n';

const STORAGE_KEY = 'dm_site_locale';

interface LanguageContextValue {
  locale: SiteLocale;
  isPtBR: boolean;
  isEsCL: boolean;
  isEnUS: boolean;
  isFrFR: boolean;
  isItIT: boolean;
  t: SiteTranslations;
  setLocale: (next: SiteLocale) => void;
  toggleLocale: () => void;
  translateText: (text: string | undefined) => string;
  pickLocale: <T>(copies: { 'pt-BR': T; 'es-CL': T; 'en-US'?: T; 'fr-FR'?: T; 'it-IT'?: T }) => T;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function detectInitialLocale(
  savedValue?: string | null,
  browserLanguages?: readonly string[] | null,
  urlLang?: string | null,
): SiteLocale {
  if (urlLang && urlLang.trim()) {
    const lower = urlLang.trim().toLowerCase();
    if (
      isSupportedSiteLocale(urlLang.trim()) ||
      lower.startsWith('pt') ||
      lower.startsWith('es') ||
      lower.startsWith('en') ||
      lower.startsWith('fr') ||
      lower.startsWith('it')
    ) {
      return resolveSiteLocale(urlLang);
    }
  }
  if (isSupportedSiteLocale(savedValue)) return savedValue;
  if (browserLanguages && browserLanguages.length > 0) {
    for (const candidate of browserLanguages) {
      if (!candidate) continue;
      const lower = candidate.trim().toLowerCase();
      if (lower.startsWith('pt')) return 'pt-BR';
      if (lower.startsWith('es')) return 'es-CL';
      if (lower.startsWith('en')) return 'en-US';
      if (lower.startsWith('fr')) return 'fr-FR';
      if (lower.startsWith('it')) return 'it-IT';
    }
  }
  return 'pt-BR';
}

function getInitialLocale(): SiteLocale {
  if (typeof window === 'undefined') return 'pt-BR';
  let urlLang: string | null = null;
  try {
    urlLang = new URLSearchParams(window.location.search).get('lang');
  } catch {
    // ignore malformed URL
  }
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Ignore storage restriction in embedded iframes
  }
  const navLangs: string[] = [];
  if (typeof navigator !== 'undefined') {
    if (Array.isArray(navigator.languages)) {
      navLangs.push(...navigator.languages);
    }
    if (navigator.language) {
      navLangs.push(navigator.language);
    }
  }
  return detectInitialLocale(saved, navLangs, urlLang);
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<SiteLocale>(getInitialLocale);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
      document.documentElement.setAttribute('translate', 'no');
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore storage restriction
    }
  }, [locale]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      setLocaleState(resolveSiteLocale(event.newValue));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setLocale = useCallback((next: SiteLocale) => {
    setLocaleState(resolveSiteLocale(next));
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const idx = SUPPORTED_SITE_LOCALES.indexOf(prev);
      return SUPPORTED_SITE_LOCALES[(idx + 1) % SUPPORTED_SITE_LOCALES.length];
    });
  }, []);

  const translateText = useCallback(
    (text: string | undefined) => translateSeedText(text, locale),
    [locale],
  );

  const pickLocale = useCallback(
    <T,>(copies: { 'pt-BR': T; 'es-CL': T; 'en-US'?: T; 'fr-FR'?: T; 'it-IT'?: T }): T =>
      pickLocaleCopy(locale, copies),
    [locale],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      isPtBR: locale === 'pt-BR',
      isEsCL: locale === 'es-CL',
      isEnUS: locale === 'en-US',
      isFrFR: locale === 'fr-FR',
      isItIT: locale === 'it-IT',
      t: SITE_TRANSLATIONS[locale],
      setLocale,
      toggleLocale,
      translateText,
      pickLocale,
    }),
    [locale, setLocale, toggleLocale, translateText, pickLocale],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      locale: 'pt-BR',
      isPtBR: true,
      isEsCL: false,
      isEnUS: false,
      isFrFR: false,
      isItIT: false,
      t: SITE_TRANSLATIONS['pt-BR'],
      setLocale: () => undefined,
      toggleLocale: () => undefined,
      translateText: (text) => text || '',
      pickLocale: (copies) => copies['pt-BR'],
    };
  }
  return ctx;
}
