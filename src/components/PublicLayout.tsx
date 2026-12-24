import React, { Suspense, useEffect, useState } from 'react';
import { ArrowRight, ArrowUp, ArrowUpRight, Mail, Menu, MessageCircle, Moon, Search, Sparkles, Sun, X } from 'lucide-react';
import { isCompleteHorizontalBrandLogo } from '../constants/brandAssets';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import { buildWhatsAppUrl, formatDateBR, getSafeHref, openExternalSafe } from '../utils/formatters';
import { trackFunnelEvent } from '../utils/analyticsTracker';
import { useHeaderScrollState } from '../hooks/useHeaderScrollState';
import { buildHeaderDynamicCssVars } from '../utils/headerScrollHelpers';
import { shouldShowMobileStickyBar } from '../utils/homeHeroHelpers';
import { lazyWithRetry } from '../utils/dynamicImportRecovery';
import { prefetchRouteChunk } from '../utils/routePrefetch';
import { BrandLogo, InstitutionalBrandMark, shouldUseInstitutionalMark } from './BrandLogo';
import { LanguageFlagSelector } from './LanguageFlagSelector';
import { PWAInstallButton } from './PWAInstallButton';

const PublicQuickSearchModal = lazyWithRetry(() =>
  import('./PublicQuickSearchModal').then((m) => ({ default: m.PublicQuickSearchModal })),
);
const SmartRelocationCopilot = lazyWithRetry(() =>
  import('./SmartRelocationCopilot').then((m) => ({ default: m.SmartRelocationCopilot })),
);

interface PublicLayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

const DEFAULT_NAV_LINKS = [
  { path: '/', label: 'Início', visivel: true },
  { path: '/ferramentas', label: 'Ferramentas', visivel: true },
  { path: '/quem-somos', label: 'Quem Somos', visivel: true },
  { path: '/videos', label: 'Vídeos', visivel: true },
  { path: '/parceiros', label: 'Parceiros', visivel: true },
  { path: '/diagnostico', label: 'Diagnóstico', visivel: true },
  { path: '/acompanhar', label: 'Portal do Cliente', visivel: true },
];

export const PublicLayout: React.FC<PublicLayoutProps> = ({ currentPath, onNavigate, children }) => {
  const { empresa, userProfile, hasDiagnosticDraft, diagnosticCache } = useApp();
  const { locale, setLocale, t, translateText, pickLocale } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [copilotLoaded, setCopilotLoaded] = useState(false);
  const [copilotPrompt, setCopilotPrompt] = useState<{ id: number; text: string } | null>(null);
  const { scrollY, scrollProgress, metrics: headerMetrics } = useHeaderScrollState({
    resetKey: currentPath,
  });
  const showScrollTop = scrollY > 520;

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [currentPath]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  const isStaff = Boolean(
    userProfile &&
      (userProfile.role === 'admin' || userProfile.role === 'consultor' || userProfile.role === 'assistente'),
  );

  const lc = empresa.layoutConfig || {};
  const rawNavItems =
    lc.linksNavegacao && lc.linksNavegacao.length > 0 ? [...lc.linksNavegacao] : [...DEFAULT_NAV_LINKS];
  if (!rawNavItems.some((item) => item.path === '/ferramentas')) {
    const homeIdx = rawNavItems.findIndex((item) => item.path === '/');
    rawNavItems.splice(homeIdx >= 0 ? homeIdx + 1 : 0, 0, {
      path: '/ferramentas',
      label: 'Ferramentas',
      visivel: true,
    });
  }
  if (!rawNavItems.some((item) => item.path === '/videos')) {
    const quemSomosIdx = rawNavItems.findIndex((item) => item.path === '/quem-somos');
    const insertAt = quemSomosIdx >= 0 ? quemSomosIdx + 1 : 1;
    rawNavItems.splice(insertAt, 0, { path: '/videos', label: 'Vídeos', visivel: true });
  }
  const allNavItems = rawNavItems
    .filter((item) => item.visivel !== false)
    .map((item) => ({
      ...item,
      localizedLabel: t.nav[item.path] || translateText(item.label),
    }));

  // Clean 3-Zone Enterprise Top Bar: Brand | Focused Navigation | Quiet Utilities + 1 Primary CTA
  const desktopNavItems = [
    ...allNavItems.filter((item) => item.path !== '/diagnostico'),
    ...(isStaff
      ? [
          {
            path: '/painel',
            label: 'Painel',
            visivel: true,
            localizedLabel: pickLocale({
              'pt-BR': 'Painel',
              'es-CL': 'Panel',
              'en-US': 'Admin',
              'fr-FR': 'Espace',
              'it-IT': 'Pannello',
            }),
          },
        ]
      : []),
  ];

  const footerPlatformPaths = new Set(['/', '/quem-somos', '/ferramentas', '/videos', '/diagnostico']);
  const footerPlatformLinks = allNavItems.filter((item) => footerPlatformPaths.has(item.path));
  const footerExtraLinks = allNavItems.filter(
    (item) => !footerPlatformPaths.has(item.path) && item.path !== '/parceiros' && item.path !== '/acompanhar',
  );

  const logoHeight = Math.min(48, Math.max(34, Number(lc.logoAlturaPx || 40)));
  const isCompleteLogo = isCompleteHorizontalBrandLogo(empresa.logoUrl);
  const showBrandText = !isCompleteLogo && (lc.mostrarNomeComLogo !== false || !empresa.logoUrl);
  const headerStyle = lc.estiloCabecalho || 'sticky_vidro';

  const hasCustomPublicCta =
    Boolean(lc.destinoCtaCabecalho) &&
    lc.destinoCtaCabecalho !== '/entrar-equipe' &&
    lc.destinoCtaCabecalho !== '/painel';
  const hasActiveResumeDraft = Boolean(
    hasDiagnosticDraft &&
      diagnosticCache.draft &&
      diagnosticCache.draft.completionPct > 0 &&
      currentPath !== '/diagnostico',
  );
  const headerCtaDest = hasCustomPublicCta ? lc.destinoCtaCabecalho! : '/diagnostico';
  const resumeLabel = pickLocale({
    'pt-BR': 'Retomar',
    'es-CL': 'Retomar',
    'en-US': 'Resume',
    'fr-FR': 'Reprendre',
    'it-IT': 'Riprendi',
  });
  const headerCtaLabel = hasCustomPublicCta
    ? translateText(lc.textoCtaCabecalho || t.headerCtaDiagnostic)
    : hasActiveResumeDraft
      ? `${resumeLabel} (${diagnosticCache.draft!.completionPct}%)`
      : pickLocale({
          'pt-BR': 'Diagnóstico Gratuito',
          'es-CL': 'Diagnóstico Gratis',
          'en-US': 'Free Diagnostic',
          'fr-FR': 'Diagnostic Gratuit',
          'it-IT': 'Diagnosi Gratuita',
        });
  const showFooterCtaBanner = currentPath !== '/' && currentPath !== '/diagnostico';

  const handleHeaderCtaClick = () => {
    setMobileMenuOpen(false);
    if (headerCtaDest.startsWith('http')) {
      openExternalSafe(headerCtaDest);
    } else {
      onNavigate(headerCtaDest);
    }
  };

  const brandShortName = empresa.nome_empresa.split('–')[0].trim();
  const waFloatingUrl = buildWhatsAppUrl(
    empresa.whatsapp,
    t.mobileBar.waGreeting(empresa.nome_empresa),
  );

  const showMobileCtaBar = shouldShowMobileStickyBar({
    enabledByConfig: lc.mostrarBarraCtaMobile !== false,
    currentPath,
    scrollY,
  });

  const isScrolled = headerMetrics.isScrolled;
  const isCompactHeader = headerMetrics.isCompact && !mobileMenuOpen && headerStyle !== 'minimal';
  const headerDynamicStyle =
    headerStyle === 'minimal'
      ? undefined
      : (buildHeaderDynamicCssVars(headerMetrics, {
          forceSolid: mobileMenuOpen,
          solidMode: headerStyle === 'solido',
        }) as React.CSSProperties);
  const headerClass =
    headerStyle === 'minimal'
      ? 'bg-white dark:bg-[#070C16] border-b border-slate-200/80 dark:border-slate-800/80 no-print'
      : headerStyle === 'solido'
        ? 'sticky top-0 z-40 header-solid-dynamic no-print'
        : 'sticky top-0 z-40 header-glass-dynamic no-print';

  const footerLogoSrc = empresa.logoDarkUrl || empresa.logoUrl;
  const headerLogoSrc = isDark ? (empresa.logoDarkUrl || empresa.logoUrl) : empresa.logoUrl;
  const useInstitutionalHeaderLogo = shouldUseInstitutionalMark(headerLogoSrc);
  const useInstitutionalFooterLogo = shouldUseInstitutionalMark(footerLogoSrc);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)] transition-colors duration-200">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#0B1628] focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        {pickLocale({
          'pt-BR': 'Pular para o conteúdo principal',
          'es-CL': 'Saltar al contenido principal',
          'en-US': 'Skip to main content',
          'fr-FR': 'Aller au contenu principal',
          'it-IT': 'Vai al contenuto principale',
        })}
      </a>

      <header
        className={headerClass}
        style={headerDynamicStyle}
        data-scroll-tier={headerMetrics.tier}
        data-scrolled={isScrolled ? 'true' : 'false'}
        data-compact={isCompactHeader ? 'true' : 'false'}
      >
        <div
          className={`header-inner-dynamic max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 xl:gap-4 ${
            isCompactHeader ? 'h-[60px] lg:h-[64px]' : 'h-[68px] lg:h-[78px]'
          }`}
        >
          {/* Zona 1: Marca Institucional (padrão original preservado) */}
          <a
            href="#/"
            aria-label={empresa.nome_empresa}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className={`flex items-center gap-3 whitespace-nowrap shrink-0 rounded-md py-1 origin-left transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-[#0F3D91] dark:focus-visible:outline-[#60A5FA] ${
              isCompactHeader ? 'scale-[0.94]' : 'scale-100'
            }`}
          >
            {useInstitutionalHeaderLogo ? (
              <InstitutionalBrandMark tone="auto" size="header" />
            ) : (
              <>
                <BrandLogo
                  src={headerLogoSrc}
                  alt={empresa.nome_empresa}
                  brandShortName={brandShortName}
                  variant={isDark ? 'dark' : 'light'}
                  priority
                  imgStyle={{ height: `${logoHeight}px` }}
                  imgClassName="w-auto max-h-[36px] lg:max-h-[42px] max-w-[180px] sm:max-w-[210px] object-contain shrink-0"
                />
                {showBrandText && (
                  <span className="font-display text-base font-bold tracking-tight text-[#0B1628] dark:text-white whitespace-nowrap truncate">
                    {brandShortName}
                  </span>
                )}
              </>
            )}
          </a>

          {/* Zona 2: Navegação Principal Limpa */}
          <nav
            className="hidden lg:flex items-center justify-center gap-0.5 xl:gap-1"
            aria-label={pickLocale({
              'pt-BR': 'Navegação principal',
              'es-CL': 'Navegación principal',
              'en-US': 'Main navigation',
              'fr-FR': 'Navigation principale',
              'it-IT': 'Navigazione principale',
            })}
          >
            {desktopNavItems.map((item) => {
              const active = currentPath === item.path;
              return (
                <a
                  key={item.path}
                  href={`#${item.path}`}
                  aria-current={active ? 'page' : undefined}
                  onMouseEnter={() => prefetchRouteChunk(item.path)}
                  onFocus={() => prefetchRouteChunk(item.path)}
                  onTouchStart={() => prefetchRouteChunk(item.path)}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.path);
                  }}
                  className={`relative px-2 xl:px-2.5 py-2 rounded-lg text-[13px] tracking-[-0.005em] whitespace-nowrap shrink-0 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    active
                      ? 'text-[#0B1628] dark:text-white font-semibold bg-slate-900/[0.045] dark:bg-white/[0.07]'
                      : 'text-slate-600 dark:text-slate-300 font-medium hover:text-[#0B1628] dark:hover:text-white hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05]'
                  }`}
                >
                  {item.localizedLabel}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-2.5 -bottom-[1px] h-[2px] rounded-full bg-[#0F3D91] dark:bg-[#E5C77B] origin-center transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      active ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
                    }`}
                  />
                </a>
              );
            })}
          </nav>

          {/* Zona 3: Utilitários Discretos + CTA Primário */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="navbar-quick-search"
              onClick={() => setQuickSearchOpen(true)}
              aria-label={pickLocale({
                'pt-BR': 'Buscar ferramentas e páginas (Ctrl+K)',
                'es-CL': 'Buscar herramientas y páginas (Ctrl+K)',
                'en-US': 'Search tools and pages (Ctrl+K)',
                'fr-FR': 'Rechercher outils et pages (Ctrl+K)',
                'it-IT': 'Cerca strumenti e pagine (Ctrl+K)',
              })}
              title={pickLocale({
                'pt-BR': 'Buscar (Ctrl+K)',
                'es-CL': 'Buscar (Ctrl+K)',
                'en-US': 'Search (Ctrl+K)',
                'fr-FR': 'Rechercher (Ctrl+K)',
                'it-IT': 'Cerca (Ctrl+K)',
              })}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.07] transition-colors shrink-0"
            >
              <Search className="w-[17px] h-[17px]" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="navbar-theme-toggle"
              onClick={toggleTheme}
              aria-label={
                isDark
                  ? pickLocale({
                      'pt-BR': 'Alternar para tema claro',
                      'es-CL': 'Cambiar a modo claro',
                      'en-US': 'Switch to light mode',
                      'fr-FR': 'Passer au mode clair',
                      'it-IT': 'Passa alla modalità chiara',
                    })
                  : pickLocale({
                      'pt-BR': 'Alternar para tema escuro',
                      'es-CL': 'Cambiar a modo oscuro',
                      'en-US': 'Switch to dark mode',
                      'fr-FR': 'Passer au mode sombre',
                      'it-IT': 'Passa alla modalità scura',
                    })
              }
              aria-pressed={isDark}
              title={
                isDark
                  ? pickLocale({
                      'pt-BR': 'Modo claro',
                      'es-CL': 'Modo claro',
                      'en-US': 'Light mode',
                      'fr-FR': 'Mode clair',
                      'it-IT': 'Modalità chiara',
                    })
                  : pickLocale({
                      'pt-BR': 'Modo escuro',
                      'es-CL': 'Modo oscuro',
                      'en-US': 'Dark mode',
                      'fr-FR': 'Mode sombre',
                      'it-IT': 'Modalità scura',
                    })
              }
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.07] transition-colors shrink-0"
            >
              {isDark ? (
                <Sun className="w-[17px] h-[17px] text-[#E5C77B]" aria-hidden="true" />
              ) : (
                <Moon className="w-[17px] h-[17px]" aria-hidden="true" />
              )}
            </button>

            <div className="hidden sm:flex items-center">
              <LanguageFlagSelector
                locale={locale}
                onChange={setLocale}
                variant="header"
                testId="header-language-selector"
              />
            </div>

            <span aria-hidden="true" className="hidden lg:inline-block mx-1.5 h-5 w-px bg-slate-200 dark:bg-slate-800" />

            <button
              type="button"
              onMouseEnter={() => prefetchRouteChunk(headerCtaDest)}
              onClick={handleHeaderCtaClick}
              className={`hidden lg:inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[12.5px] font-semibold rounded-lg whitespace-nowrap shrink-0 transition-all ${
                currentPath === headerCtaDest
                  ? 'bg-slate-100 dark:bg-white/[0.08] text-[#0B1628] dark:text-white border border-slate-200 dark:border-slate-700'
                  : 'bg-[#0B1628] hover:bg-[#142544] text-white dark:bg-[#E5C77B] dark:hover:bg-[#d8b865] dark:text-[#070E1C] shadow-xs'
              }`}
            >
              {headerCtaLabel}
              {currentPath !== headerCtaDest && (
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              aria-label={
                mobileMenuOpen
                  ? pickLocale({
                      'pt-BR': 'Fechar menu',
                      'es-CL': 'Cerrar menú',
                      'en-US': 'Close menu',
                      'fr-FR': 'Fermer le menu',
                      'it-IT': 'Chiudi menu',
                    })
                  : pickLocale({
                      'pt-BR': 'Abrir menu',
                      'es-CL': 'Abrir menú',
                      'en-US': 'Open menu',
                      'fr-FR': 'Ouvrir le menu',
                      'it-IT': 'Apri menu',
                    })
              }
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-[#0B1628] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.07] min-h-[40px] min-w-[40px] flex items-center justify-center transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Menu Mobile Modernizado com backdrop clicável */}
        {mobileMenuOpen && (
          <>
            <div
              aria-hidden="true"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden fixed inset-x-0 bottom-0 top-[68px] z-30 bg-[#070B12]/55 backdrop-blur-[3px] nav-backdrop-enter"
            />
            <div className="lg:hidden relative z-40 bg-white/98 dark:bg-[#0A111F]/98 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800/80 shadow-xl max-h-[calc(100dvh-68px)] overflow-y-auto nav-drawer-enter">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {allNavItems.map((item) => {
                  const active = currentPath === item.path;
                  return (
                    <a
                      key={item.path}
                      href={`#${item.path}`}
                      aria-current={active ? 'page' : undefined}
                      onTouchStart={() => prefetchRouteChunk(item.path)}
                      onClick={(e) => {
                        e.preventDefault();
                        setMobileMenuOpen(false);
                        onNavigate(item.path);
                      }}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm transition-colors ${
                        active
                          ? 'bg-slate-100 dark:bg-white/[0.08] text-[#0B1628] dark:text-white font-semibold'
                          : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <span>{item.localizedLabel}</span>
                      {active && (
                        <ArrowRight
                          className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C77B] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </a>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onTouchStart={() => prefetchRouteChunk(headerCtaDest)}
                  onClick={handleHeaderCtaClick}
                  className="flex-1 px-4 py-3 text-sm font-semibold text-white dark:text-[#070E1C] bg-[#0B1628] dark:bg-[#E5C77B] rounded-lg text-center inline-flex items-center justify-center gap-2"
                >
                  {headerCtaLabel}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href={waFloatingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackFunnelEvent('whatsapp_cta_click', {
                      source_surface: 'mobile_menu',
                      locale,
                    });
                  }}
                  className="px-4 py-3 text-sm font-semibold text-[#0B1628] dark:text-white border border-slate-200 dark:border-slate-700 rounded-lg text-center inline-flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  WhatsApp
                </a>
              </div>

              <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <LanguageFlagSelector
                    locale={locale}
                    onChange={setLocale}
                    variant="compact"
                  />
                  <PWAInstallButton variant="header" />
                </div>

                <div className="flex items-center gap-4 text-xs">
                  <a
                    href="#/seja-parceiro"
                    onTouchStart={() => prefetchRouteChunk('/seja-parceiro')}
                    onClick={(e) => {
                      e.preventDefault();
                      setMobileMenuOpen(false);
                      onNavigate('/seja-parceiro');
                    }}
                    className="font-semibold text-[#0F3D91] dark:text-[#E5C77B] hover:underline"
                  >
                    {t.nav['/seja-parceiro']}
                  </a>
                  <a
                    href={isStaff ? '#/painel' : '#/entrar-equipe'}
                    onClick={(e) => {
                      e.preventDefault();
                      setMobileMenuOpen(false);
                      onNavigate(isStaff ? '/painel' : '/entrar-equipe');
                    }}
                    className="font-medium text-slate-500 dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white"
                  >
                    {isStaff
                      ? pickLocale({
                          'pt-BR': 'Abrir painel',
                          'es-CL': 'Panel interno',
                          'en-US': 'Open admin',
                          'fr-FR': 'Ouvrir l’espace',
                          'it-IT': 'Apri pannello',
                        })
                      : t.footer.teamArea}
                  </a>
                </div>
              </div>
              </div>
            </div>
          </>
        )}
        {/* Barra sutil de progresso de leitura (GPU-composited transform + fade suave, 0px de altura extra) */}
        <div
          aria-hidden="true"
          data-testid="header-scroll-progress"
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-transparent overflow-hidden transition-opacity duration-300 ease-out ${
            scrollProgress > 0.01 ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div
            className="h-full w-full origin-left bg-[#0F3D91] dark:bg-[#E5C77B] transition-transform duration-150 ease-out"
            style={{ transform: `scaleX(${scrollProgress.toFixed(4)})` }}
          />
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className={`flex-1 focus:outline-none ${showMobileCtaBar ? 'pb-14 md:pb-0' : ''}`}>
        {children}
      </main>

      <footer
        className="text-slate-300 border-t border-white/[0.08] no-print cv-auto"
        style={{ backgroundColor: 'var(--color-footer-bg)' }}
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pt-14 pb-12 lg:pt-16 lg:pb-14">
          {/* Faixa Executiva de Conversão no Topo do Rodapé (exibida em páginas internas para evitar duplicidade com o banner final da Home) */}
          {showFooterCtaBanner && (
            <div className="rounded-2xl bg-white/[0.035] border border-white/[0.08] p-6 sm:p-8 mb-14 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E5C77B]">
                  {pickLocale({
                    'pt-BR': 'Planejamento migratório estruturado',
                    'es-CL': 'Planificación migratoria estructurada',
                    'en-US': 'Structured immigration planning',
                    'fr-FR': 'Planification migratoire structurée',
                    'it-IT': 'Pianificazione migratoria strutturata',
                  })}
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                  {pickLocale({
                    'pt-BR': 'Pronto para organizar sua mudança ou residência no Chile com segurança?',
                    'es-CL': '¿Listo para organizar tu mudanza o residencia en Chile con seguridad?',
                    'en-US': 'Ready to organize your move or residency in Chile with confidence?',
                    'fr-FR': 'Prêt à organiser votre résidence ou installation au Chili sereinement ?',
                    'it-IT': 'Pronto a organizzare trasferimento o residenza in Cile in sicurezza?',
                  })}
                </h2>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {pickLocale({
                    'pt-BR': 'Faça o diagnóstico gratuito em 2 minutos ou converse diretamente com nossa equipe.',
                    'es-CL': 'Completa el diagnóstico gratuito en 2 minutos o conversa directamente con nuestro equipo.',
                    'en-US': 'Complete the free 2-minute diagnostic or speak directly with our advisory team.',
                    'fr-FR': 'Réalisez le diagnostic gratuit en 2 minutes ou échangez directement avec notre équipe.',
                    'it-IT': 'Completa la diagnosi gratuita in 2 minuti o parla direttamente con il nostro team.',
                  })}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onMouseEnter={() => prefetchRouteChunk('/diagnostico')}
                  onClick={() => onNavigate('/diagnostico')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#E5C77B] hover:bg-[#d8b865] text-[#070E1C] text-sm font-semibold transition-colors cursor-pointer"
                >
                  {t.headerCtaDiagnostic}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <a
                  href={waFloatingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-white/15 bg-white/[0.04] hover:bg-white/[0.09] text-white text-sm font-medium transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  {pickLocale({
                    'pt-BR': 'Falar no WhatsApp',
                    'es-CL': 'WhatsApp directo',
                    'en-US': 'Chat on WhatsApp',
                    'fr-FR': 'WhatsApp direct',
                    'it-IT': 'Scrivi su WhatsApp',
                  })}
                </a>
              </div>
            </div>
          )}

          {/* Grade Equilibrada de 4 Colunas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-12 border-b border-white/[0.08]">
            {/* Coluna 1: Marca (padrão original da logo preservado) + Dados Institucionais */}
            <div className="sm:col-span-2 lg:col-span-4 space-y-4 lg:pr-6">
              {useInstitutionalFooterLogo ? (
                <InstitutionalBrandMark tone="dark" size="footer" />
              ) : (
                <>
                  <BrandLogo
                    src={footerLogoSrc}
                    alt={empresa.nome_empresa}
                    brandShortName={brandShortName}
                    variant="dark"
                    lazy
                    imgClassName="h-11 w-auto max-w-[240px] object-contain"
                  />
                  {!isCompleteHorizontalBrandLogo(footerLogoSrc) && (
                    <p className="font-display text-lg font-bold tracking-tight text-white">{empresa.nome_empresa}</p>
                  )}
                </>
              )}
              <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
                {translateText(lc.rodapeSubtitulo) || t.footer.defaultSubtitle}
              </p>
              <div className="pt-1 space-y-1 text-xs text-slate-400/90">
                <p>{translateText(empresa.endereco_cidade)}</p>
                <p>{translateText(empresa.razao_social_cnpj_rut)}</p>
              </div>
            </div>

            {/* Coluna 2: Plataforma */}
            <div className="lg:col-span-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-4">
                {pickLocale({
                  'pt-BR': 'Plataforma',
                  'es-CL': 'Plataforma',
                  'en-US': 'Platform',
                  'fr-FR': 'Plateforme',
                  'it-IT': 'Piattaforma',
                })}
              </p>
              <ul className="space-y-2.5 text-sm">
                {footerPlatformLinks.map((item) => (
                  <li key={item.path}>
                    <a
                      href={`#${item.path}`}
                      onMouseEnter={() => prefetchRouteChunk(item.path)}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(item.path);
                      }}
                      className="text-slate-300/90 hover:text-white transition-colors"
                    >
                      {item.localizedLabel}
                    </a>
                  </li>
                ))}
                {footerExtraLinks.map((item) => (
                  <li key={item.path}>
                    <a
                      href={`#${item.path}`}
                      onMouseEnter={() => prefetchRouteChunk(item.path)}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(item.path);
                      }}
                      className="text-slate-300/90 hover:text-white transition-colors"
                    >
                      {item.localizedLabel}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Coluna 3: Clientes & Parceiros */}
            <div className="lg:col-span-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-4">
                {pickLocale({
                  'pt-BR': 'Clientes & Parceiros',
                  'es-CL': 'Clientes y Aliados',
                  'en-US': 'Clients & Partners',
                  'fr-FR': 'Clients & Partenaires',
                  'it-IT': 'Clienti & Partner',
                })}
              </p>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <a
                    href="#/acompanhar"
                    onMouseEnter={() => prefetchRouteChunk('/acompanhar')}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/acompanhar');
                    }}
                    className="text-slate-300/90 hover:text-white transition-colors"
                  >
                    {t.nav['/acompanhar']}
                  </a>
                </li>
                <li>
                  <a
                    href="#/parceiros"
                    onMouseEnter={() => prefetchRouteChunk('/parceiros')}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/parceiros');
                    }}
                    className="text-slate-300/90 hover:text-white transition-colors"
                  >
                    {pickLocale({
                      'pt-BR': 'Parceiros Credenciados',
                      'es-CL': 'Aliados Acreditados',
                      'en-US': 'Accredited Partners',
                      'fr-FR': 'Partenaires Agréés',
                      'it-IT': 'Partner Accreditati',
                    })}
                  </a>
                </li>
                <li>
                  <a
                    href="#/seja-parceiro"
                    onMouseEnter={() => prefetchRouteChunk('/seja-parceiro')}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/seja-parceiro');
                    }}
                    className="inline-flex items-center gap-1 text-[#E5C77B] hover:text-white transition-colors font-medium"
                  >
                    {t.nav['/seja-parceiro']}
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </li>
                <li className="pt-2">
                  <a
                    href={isStaff ? '#/painel' : '#/entrar-equipe'}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(isStaff ? '/painel' : '/entrar-equipe');
                    }}
                    className="text-xs text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    {isStaff
                      ? pickLocale({
                          'pt-BR': 'Abrir painel da equipe',
                          'es-CL': 'Abrir panel interno',
                          'en-US': 'Open team dashboard',
                          'fr-FR': 'Ouvrir l’espace équipe',
                          'it-IT': 'Apri pannello team',
                        })
                      : t.footer.teamArea}
                  </a>
                </li>
              </ul>
            </div>

            {/* Coluna 4: Atendimento & Canais */}
            <div className="lg:col-span-3 space-y-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                {t.footer.supportCompliance}
              </p>
              <div className="space-y-2 text-sm">
                <a
                  href={`mailto:${empresa.email}`}
                  className="flex items-center gap-2 text-slate-200 hover:text-white transition-colors break-all"
                >
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>{empresa.email}</span>
                </a>
                <a
                  href={waFloatingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackFunnelEvent('whatsapp_cta_click', {
                      source_surface: 'footer',
                      locale,
                    });
                  }}
                  className="flex items-center gap-2 text-slate-300 hover:text-white transition-colors tabular-nums"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>{empresa.whatsapp}</span>
                </a>
              </div>

              {(getSafeHref(empresa.siteInstagram) || getSafeHref(empresa.siteLinkedIn)) && (
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                  {getSafeHref(empresa.siteInstagram) && (
                    <a
                      href={getSafeHref(empresa.siteInstagram)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
                    >
                      {t.footer.instagramLabel}
                      <ArrowUpRight className="w-3 h-3 text-slate-400" aria-hidden="true" />
                    </a>
                  )}
                  {getSafeHref(empresa.siteLinkedIn) && (
                    <a
                      href={getSafeHref(empresa.siteLinkedIn)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
                    >
                      {t.footer.linkedinLabel}
                      <ArrowUpRight className="w-3 h-3 text-slate-400" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}

              {empresa.ultimaRevisaoNormativa && (
                <p className="text-xs text-slate-400/80 tabular-nums pt-1">
                  {t.footer.lastLegalReview} {formatDateBR(empresa.ultimaRevisaoNormativa)}
                </p>
              )}
            </div>
          </div>

          {/* Rodapé Inferior: Preferências Agrupadas + Copyright + Aviso Legal */}
          <div className="pt-8 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <p className="text-xs text-slate-400">
                © {new Date().getFullYear()} {brandShortName} · {translateText(lc.rodapeCopyright) || t.footer.defaultCopyright}
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <PWAInstallButton variant="footer" />
                <LanguageFlagSelector
                  locale={locale}
                  onChange={setLocale}
                  variant="footer"
                />
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-pressed={isDark}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/12 bg-white/[0.04] hover:bg-white/[0.09] text-xs font-medium text-slate-300 transition-colors cursor-pointer"
                >
                  {isDark ? <Sun className="w-3.5 h-3.5 text-[#E5C77B]" /> : <Moon className="w-3.5 h-3.5 text-slate-400" />}
                  {isDark
                    ? pickLocale({
                        'pt-BR': 'Modo claro',
                        'es-CL': 'Modo claro',
                        'en-US': 'Light mode',
                        'fr-FR': 'Mode clair',
                        'it-IT': 'Modalità chiara',
                      })
                    : pickLocale({
                        'pt-BR': 'Modo escuro',
                        'es-CL': 'Modo oscuro',
                        'en-US': 'Dark mode',
                        'fr-FR': 'Mode sombre',
                        'it-IT': 'Modalità scura',
                      })}
                </button>
              </div>
            </div>

            <p className="text-[11.5px] leading-relaxed text-slate-400/75 max-w-5xl">
              {translateText(empresa.avisoLegal) || t.footer.defaultLegalNotice}
            </p>
          </div>
        </div>
      </footer>

      {/* Barra inferior fixa CTA compacta no mobile (surge após rolar o hero; mantém chrome fixo total <= 14% da altura) */}
      {showMobileCtaBar && (
        <div
          data-testid="mobile-sticky-cta-bar"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0D1422]/95 backdrop-blur-md border-t border-[#E5E7EB] dark:border-[#1E293B] px-3.5 py-2 flex items-center gap-2 no-print shadow-[0_-6px_20px_rgba(11,22,40,0.08)]"
        >
          <button
            type="button"
            onTouchStart={() => prefetchRouteChunk('/diagnostico')}
            onClick={() => onNavigate('/diagnostico')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold text-white dark:text-[#070E1C] bg-[#0B1628] dark:bg-[#E5C77B] min-h-[38px] whitespace-nowrap shrink-0"
          >
            <span className="truncate">
              {hasActiveResumeDraft
                ? `${resumeLabel} (${diagnosticCache.draft!.completionPct}%)`
                : pickLocale({
                    'pt-BR': 'Diagnóstico Grátis',
                    'es-CL': 'Diagnóstico Gratis',
                    'en-US': 'Free Diagnostic',
                    'fr-FR': 'Diagnostic Gratuit',
                    'it-IT': 'Diagnosi Gratuita',
                  })}
            </span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
          <a
            href={waFloatingUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              trackFunnelEvent('whatsapp_cta_click', {
                source_surface: 'mobile_sticky_bar',
                locale,
              });
            }}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] text-[#0B1628] dark:text-white text-xs font-semibold min-h-[38px] whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            WhatsApp
          </a>
        </div>
      )}

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={pickLocale({
            'pt-BR': 'Voltar ao topo',
            'es-CL': 'Volver arriba',
            'en-US': 'Back to top',
            'fr-FR': 'Retour en haut',
            'it-IT': 'Torna in alto',
          })}
          title={pickLocale({
            'pt-BR': 'Voltar ao topo',
            'es-CL': 'Volver arriba',
            'en-US': 'Back to top',
            'fr-FR': 'Retour en haut',
            'it-IT': 'Torna in alto',
          })}
          className={`fixed right-4 z-40 inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#D1D5DB] dark:border-[#263652] bg-white/95 dark:bg-[#0D1422]/95 text-[#0B1628] dark:text-slate-100 shadow-md hover:bg-[#F1F4F8] dark:hover:bg-[#16233B] transition-all no-print cursor-pointer ${
            showMobileCtaBar ? 'bottom-28 md:bottom-20' : 'bottom-20'
          }`}
        >
          <ArrowUp className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
      {copilotLoaded || copilotPrompt ? (
        <Suspense fallback={null}>
          <SmartRelocationCopilot
            currentPath={currentPath}
            onNavigate={onNavigate}
            externalPrompt={copilotPrompt}
            onConsumeExternalPrompt={() => setCopilotPrompt(null)}
            showMobileCtaBar={showMobileCtaBar}
            defaultOpen={copilotLoaded && !copilotPrompt}
          />
        </Suspense>
      ) : (
        <button
          type="button"
          data-testid="smart-copilot-trigger"
          onClick={() => setCopilotLoaded(true)}
          aria-label={pickLocale({
            'pt-BR': 'Abrir Assistente Inteligente D&M',
            'es-CL': 'Abrir Asistente Inteligente D&M',
            'en-US': 'Open D&M Smart Assistant',
            'fr-FR': 'Ouvrir l’Assistant Intelligent D&M',
            'it-IT': 'Apri Assistente Intelligente D&M',
          })}
          className={`fixed right-3.5 md:right-4 z-40 inline-flex items-center justify-center md:gap-2 w-11 h-11 md:w-auto md:h-auto md:px-4 md:py-2.5 rounded-full md:rounded-xl bg-[#0B1628] hover:bg-[#132440] text-white dark:bg-[#E5C77B] dark:hover:bg-[#F0D692] dark:text-[#070E1C] border border-white/15 dark:border-[#C9A86A] shadow-[0_12px_30px_-10px_rgba(7,14,28,0.45)] transition-colors no-print cursor-pointer whitespace-nowrap shrink-0 ${
            showMobileCtaBar ? 'bottom-20 md:bottom-6' : 'bottom-5 md:bottom-6'
          }`}
        >
          <Sparkles className="w-4 h-4 text-[#E5C77B] dark:text-[#070E1C] shrink-0" aria-hidden="true" />
          <span className="hidden md:inline text-xs font-semibold tracking-tight">
            {pickLocale({
              'pt-BR': 'Assistente D&M',
              'es-CL': 'Asistente D&M',
              'en-US': 'D&M Assistant',
              'fr-FR': 'Assistant D&M',
              'it-IT': 'Assistente D&M',
            })}
          </span>
        </button>
      )}
      {quickSearchOpen && (
        <Suspense fallback={null}>
          <PublicQuickSearchModal
            open={quickSearchOpen}
            onClose={() => setQuickSearchOpen(false)}
            onNavigate={onNavigate}
            onAskCopilot={(question) => {
              setCopilotLoaded(true);
              setCopilotPrompt({ id: Date.now(), text: question });
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
