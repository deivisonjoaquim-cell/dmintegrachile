import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { AiServiceHealthMonitor } from './components/AiServiceHealthMonitor';
import { BrandRibbon } from './components/BrandLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GlobalErrorToast } from './components/GlobalErrorToast';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PublicLayout } from './components/PublicLayout';
import { RouteAnalyticsTracker } from './components/RouteAnalyticsTracker';
import { SkeletonBlock } from './components/ui/DesignSystem';
import { AppProvider } from './contexts/AppContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { HomePage } from './pages/HomePage';
import { installGlobalErrorHandlers } from './services/errorService';
import { lazyWithRetry } from './utils/dynamicImportRecovery';
import { routeLoaders } from './utils/routePrefetch';

const FerramentasPage = lazyWithRetry(() => routeLoaders['/ferramentas']().then((m) => ({ default: m.FerramentasPage })));
const QuemSomosPage = lazyWithRetry(() => routeLoaders['/quem-somos']().then((m) => ({ default: m.QuemSomosPage })));
const VideosPage = lazyWithRetry(() => routeLoaders['/videos']().then((m) => ({ default: m.VideosPage })));
const ParceirosPage = lazyWithRetry(() => routeLoaders['/parceiros']().then((m) => ({ default: m.ParceirosPage })));
const SejaParceiroPage = lazyWithRetry(() => routeLoaders['/seja-parceiro']().then((m) => ({ default: m.SejaParceiroPage })));
const DiagnosticoPage = lazyWithRetry(() => routeLoaders['/diagnostico']().then((m) => ({ default: m.DiagnosticoPage })));
const AuthGatePage = lazyWithRetry(() => routeLoaders['/acompanhar']().then((m) => ({ default: m.AuthGatePage })));
const PortalClientePage = lazyWithRetry(() => routeLoaders['/portal']().then((m) => ({ default: m.PortalClientePage })));
const PainelPage = lazyWithRetry(() => routeLoaders['/painel']().then((m) => ({ default: m.PainelPage })));
const LogosPage = lazyWithRetry(() => routeLoaders['/logos']().then((m) => ({ default: m.LogosPage })));

function normalizePath(raw: string): string {
  const withoutHash = raw.startsWith('#') ? raw.slice(1) : raw;
  const clean = withoutHash.split('?')[0].replace(/\/+$/, '') || '/';
  return clean.startsWith('/') ? clean : `/${clean}`;
}

function getInitialPath(): string {
  if (window.location.hash && window.location.hash.startsWith('#/')) {
    return normalizePath(window.location.hash);
  }
  return normalizePath(window.location.pathname);
}

const PageLoader: React.FC = () => (
  <div className="max-w-5xl mx-auto p-6 sm:p-10">
    <SkeletonBlock rows={4} />
  </div>
);

const NotFoundView: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { pickLocale } = useLanguage();
  return (
    <div className="py-16 sm:py-24 px-4">
      <div className="max-w-lg mx-auto bg-white dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] rounded-2xl overflow-hidden text-center shadow-[0_12px_36px_rgba(11,31,51,0.06)]">
        <BrandRibbon className="h-[3px] w-full" />
        <div className="p-8 sm:p-10 space-y-4">
          <p className="brand-kicker">
            {pickLocale({
              'pt-BR': 'Erro 404 · Página não encontrada',
              'es-CL': 'Error 404 · Página no encontrada',
              'en-US': 'Error 404 · Page not found',
              'fr-FR': 'Erreur 404 · Page introuvable',
              'it-IT': 'Errore 404 · Pagina non trovata',
            })}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#0B1F33] dark:text-white text-balance">
            {pickLocale({
              'pt-BR': 'Este endereço não está disponível.',
              'es-CL': 'Esta dirección no está disponible.',
              'en-US': 'This address is not available.',
              'fr-FR': 'Cette adresse n’est pas disponible.',
              'it-IT': 'Questo indirizzo non è disponibile.',
            })}
          </h1>
          <p className="text-sm text-[#4A5A6D] dark:text-slate-300 leading-relaxed">
            {pickLocale({
              'pt-BR': 'O caminho acessado foi movido ou não existe mais. Retorne à página inicial ou escolha um dos atalhos principais.',
              'es-CL': 'La ruta que buscas fue movida o ya no existe. Vuelve al inicio o elige uno de los accesos principales.',
              'en-US': 'The route you requested was moved or no longer exists. Return home or jump to one of the main sections below.',
              'fr-FR': 'Le lien demandé a été déplacé ou n’existe plus. Revenez à l’accueil ou utilisez l’un des accès principaux.',
              'it-IT': 'Il percorso richiesto è stato spostato o non esiste più. Torna alla home o scegli una delle sezioni principali.',
            })}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white bg-[#0B1628] dark:bg-[#E5C77B] dark:text-[#070E1C] hover:opacity-95 transition-opacity whitespace-nowrap"
            >
              {pickLocale({
                'pt-BR': 'Voltar ao Início',
                'es-CL': 'Volver al Inicio',
                'en-US': 'Back to Home',
                'fr-FR': 'Retour à l’Accueil',
                'it-IT': 'Torna alla Home',
              })}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/diagnostico')}
              className="px-5 py-2.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#11263D] hover:bg-[#F1EDE4] dark:hover:bg-[#183350] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 transition-colors whitespace-nowrap"
            >
              {pickLocale({
                'pt-BR': 'Fazer Diagnóstico Gratuito',
                'es-CL': 'Hacer Diagnóstico Gratuito',
                'en-US': 'Start Free Diagnostic',
                'fr-FR': 'Lancer le Diagnostic Gratuit',
                'it-IT': 'Inizia Diagnosi Gratuita',
              })}
            </button>
          </div>
          <div className="pt-4 border-t border-[#E5DFD2] dark:border-[#1C324B] flex flex-wrap justify-center gap-4 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('/ferramentas')}
              className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
            >
              {pickLocale({
                'pt-BR': '9 Ferramentas Gratuitas',
                'es-CL': '9 Herramientas Gratuitas',
                'en-US': '9 Free Tools',
                'fr-FR': '9 Outils Gratuits',
                'it-IT': '9 Strumenti Gratuiti',
              })}
            </button>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <button
              type="button"
              onClick={() => onNavigate('/parceiros')}
              className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
            >
              {pickLocale({
                'pt-BR': 'Parceiros Credenciados',
                'es-CL': 'Aliados Acreditados',
                'en-US': 'Accredited Partners',
                'fr-FR': 'Partenaires Agréés',
                'it-IT': 'Partner Accreditati',
              })}
            </button>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <button
              type="button"
              onClick={() => onNavigate('/acompanhar')}
              className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
            >
              {pickLocale({
                'pt-BR': 'Portal do Cliente',
                'es-CL': 'Portal del Cliente',
                'en-US': 'Client Portal',
                'fr-FR': 'Portail Client',
                'it-IT': 'Portale Clienti',
              })}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

type LocalizedRouteCopy = {
  'pt-BR': string;
  'es-CL': string;
  'en-US': string;
  'fr-FR': string;
  'it-IT': string;
};

const ROUTE_TITLES: Record<string, LocalizedRouteCopy> = {
  '/': {
    'pt-BR': 'D&M Integra Chile – Relocation & Assessoria',
    'es-CL': 'D&M Integra Chile – Relocation y Asesoría Migratoria',
    'en-US': 'D&M Integra Chile – Immigration & Relocation Advisory',
    'fr-FR': 'D&M Integra Chile – Immigration & Relocation au Chili',
    'it-IT': 'D&M Integra Chile – Immigrazione e Relocation in Cile',
  },
  '/ferramentas': {
    'pt-BR': 'Ferramentas Gratuitas | D&M Integra Chile',
    'es-CL': 'Herramientas Gratuitas | D&M Integra Chile',
    'en-US': 'Free Relocation Tools | D&M Integra Chile',
    'fr-FR': 'Outils Gratuits | D&M Integra Chile',
    'it-IT': 'Strumenti Gratuiti | D&M Integra Chile',
  },
  '/quem-somos': {
    'pt-BR': 'Quem Somos | D&M Integra Chile',
    'es-CL': 'Quiénes Somos | D&M Integra Chile',
    'en-US': 'About Us | D&M Integra Chile',
    'fr-FR': 'À Propos | D&M Integra Chile',
    'it-IT': 'Chi Siamo | D&M Integra Chile',
  },
  '/videos': {
    'pt-BR': 'Guias em Vídeo | D&M Integra Chile',
    'es-CL': 'Guías en Video | D&M Integra Chile',
    'en-US': 'Video Guides | D&M Integra Chile',
    'fr-FR': 'Guides Vidéo | D&M Integra Chile',
    'it-IT': 'Guide Video | D&M Integra Chile',
  },
  '/parceiros': {
    'pt-BR': 'Parceiros Credenciados | D&M Integra Chile',
    'es-CL': 'Aliados Acreditados | D&M Integra Chile',
    'en-US': 'Accredited Partners | D&M Integra Chile',
    'fr-FR': 'Partenaires Agréés | D&M Integra Chile',
    'it-IT': 'Partner Accreditati | D&M Integra Chile',
  },
  '/seja-parceiro': {
    'pt-BR': 'Candidatura de Parceiro B2B | D&M Integra Chile',
    'es-CL': 'Postulación de Aliado B2B | D&M Integra Chile',
    'en-US': 'B2B Partner Application | D&M Integra Chile',
    'fr-FR': 'Candidature Partenaire B2B | D&M Integra Chile',
    'it-IT': 'Candidatura Partner B2B | D&M Integra Chile',
  },
  '/diagnostico': {
    'pt-BR': 'Diagnóstico Migratório Gratuito | D&M Integra Chile',
    'es-CL': 'Diagnóstico Migratorio Gratuito | D&M Integra Chile',
    'en-US': 'Free Immigration Diagnostic | D&M Integra Chile',
    'fr-FR': 'Diagnostic Migratoire Gratuit | D&M Integra Chile',
    'it-IT': 'Diagnosi Migratoria Gratuita | D&M Integra Chile',
  },
  '/acompanhar': {
    'pt-BR': 'Acompanhar Meu Processo | D&M Integra Chile',
    'es-CL': 'Seguir Mi Proceso | D&M Integra Chile',
    'en-US': 'Track My Process | D&M Integra Chile',
    'fr-FR': 'Suivre Mon Dossier | D&M Integra Chile',
    'it-IT': 'Segui la Mia Pratica | D&M Integra Chile',
  },
  '/entrar-equipe': {
    'pt-BR': 'Área da Equipe | D&M Integra Chile',
    'es-CL': 'Área del Equipo | D&M Integra Chile',
    'en-US': 'Team Portal | D&M Integra Chile',
    'fr-FR': 'Espace Équipe | D&M Integra Chile',
    'it-IT': 'Area Team | D&M Integra Chile',
  },
  '/portal': {
    'pt-BR': 'Portal do Cliente | D&M Integra Chile',
    'es-CL': 'Portal del Cliente | D&M Integra Chile',
    'en-US': 'Client Portal | D&M Integra Chile',
    'fr-FR': 'Portail Client | D&M Integra Chile',
    'it-IT': 'Portale Clienti | D&M Integra Chile',
  },
  '/painel': {
    'pt-BR': 'Painel da Consultoria | D&M Integra Chile',
    'es-CL': 'Panel de la Consultoría | D&M Integra Chile',
    'en-US': 'Advisory Dashboard | D&M Integra Chile',
    'fr-FR': 'Tableau de Bord Conseil | D&M Integra Chile',
    'it-IT': 'Pannello Consulenza | D&M Integra Chile',
  },
  '/logos': {
    'pt-BR': 'Kit de Identidade & Logos | D&M Integra Chile',
    'es-CL': 'Kit de Identidad y Logos | D&M Integra Chile',
    'en-US': 'Brand Identity & Logos Kit | D&M Integra Chile',
    'fr-FR': 'Kit Identité & Logos | D&M Integra Chile',
    'it-IT': 'Kit Identità e Loghi | D&M Integra Chile',
  },
  '/kit-logos': {
    'pt-BR': 'Kit de Identidade & Logos | D&M Integra Chile',
    'es-CL': 'Kit de Identidad y Logos | D&M Integra Chile',
    'en-US': 'Brand Identity & Logos Kit | D&M Integra Chile',
    'fr-FR': 'Kit Identité & Logos | D&M Integra Chile',
    'it-IT': 'Kit Identità e Loghi | D&M Integra Chile',
  },
};

const ROUTE_DESCRIPTIONS: Record<string, LocalizedRouteCopy> = {
  '/': {
    'pt-BR': 'Assessoria completa de imigração e relocation para brasileiros no Chile: visto SERMIG, RUT, diagnóstico gratuito e Portal do Cliente.',
    'es-CL': 'Asesoría integral de inmigración y relocation en Chile: visa SERMIG, RUT, diagnóstico gratuito y Portal del Cliente.',
    'en-US': 'Complete immigration and relocation advisory for moving to Chile: SERMIG visa, RUT ID, free diagnostic, and Client Portal.',
    'fr-FR': 'Conseil complet en immigration et relocation au Chili : visa SERMIG, RUT, diagnostic gratuit et Portail Client.',
    'it-IT': 'Consulenza completa di immigrazione e relocation in Cile: visto SERMIG, RUT, diagnosi gratuita e Portale Clienti.',
  },
  '/ferramentas': {
    'pt-BR': '9 ferramentas gratuitas para morar no Chile: Quiz de Vistos, Custo Familiar BRL/CLP, Residência Fiscal, Apostila de Haia, Poder de Compra e Cronograma.',
    'es-CL': '9 herramientas gratuitas para vivir en Chile: Quiz de Visas, Costo Familiar BRL/CLP, Residencia Fiscal, Apostilla de La Haya y Cronograma.',
    'en-US': '9 free tools for moving to Chile: Visa Quiz, Family Cost Calculator, Tax Residency, Hague Apostille, Purchasing Power, and Timeline.',
    'fr-FR': '9 outils gratuits pour vivre au Chili : Quiz Visa, Coût Familial, Résidence Fiscale, Apostille de La Haye et Calendrier.',
    'it-IT': '9 strumenti gratuiti per vivere in Cile: Quiz Visti, Costo Familiare, Residenza Fiscale, Apostille dell’Aia e Cronoprogramma.',
  },
  '/quem-somos': {
    'pt-BR': 'Conheça a D&M Integra Chile, nossa metodologia jurídica transparente sob a Ley 21.325 e nossa atuação Brasil-Chile.',
    'es-CL': 'Conoce a D&M Integra Chile, nuestra metodología transparente bajo la Ley 21.325 y nuestra operación Brasil-Chile.',
    'en-US': 'Meet D&M Integra Chile, our transparent legal methodology under Chile’s Ley 21.325, and our Brazil–Chile advisory team.',
    'fr-FR': 'Découvrez D&M Integra Chile, notre méthodologie transparente sous la Loi 21.325 et notre accompagnement Brésil–Chili.',
    'it-IT': 'Scopri D&M Integra Chile, la nostra metodologia trasparente sotto la Legge 21.325 e il nostro supporto Brasile–Cile.',
  },
  '/videos': {
    'pt-BR': 'Guias em vídeo sobre vistos chilenos, Acordo Mercosul, SERMIG, PDI, RUT e planejamento da mudança.',
    'es-CL': 'Guías en video sobre visas chilenas, Acuerdo Mercosur, SERMIG, PDI, RUT y planificación de mudanza.',
    'en-US': 'Video guides covering Chilean visas, Mercosur Agreement, SERMIG filing, PDI registration, RUT, and relocation planning.',
    'fr-FR': 'Guides vidéo sur les visas chiliens, l’accord Mercosur, SERMIG, PDI, RUT et la préparation de votre installation.',
    'it-IT': 'Guide video sui visti cileni, Accordo Mercosur, SERMIG, PDI, RUT e pianificazione del trasferimento.',
  },
  '/parceiros': {
    'pt-BR': 'Rede curada de parceiros no Brasil e no Chile: imobiliárias, contabilidade fiscal, tradutores juramentados e RH.',
    'es-CL': 'Red curada de aliados en Brasil y Chile: inmobiliarias, contabilidad tributaria, traductores y RRHH.',
    'en-US': 'Curated partner network across Brazil and Chile: real estate, tax accounting, certified translators, and HR.',
    'fr-FR': 'Réseau sélectionné de partenaires au Brésil et au Chili : immobilier, fiscalité, traducteurs assermentés et RH.',
    'it-IT': 'Rete selezionata di partner in Brasile e Cile: immobiliare, contabilità fiscale, traduttori giurati e HR.',
  },
  '/seja-parceiro': {
    'pt-BR': 'Cadastre sua empresa na rede de parceiros B2B da D&M Integra Chile e atenda brasileiros em mudança para o Chile.',
    'es-CL': 'Postula tu empresa a la red de aliados B2B de D&M Integra Chile y atiende a familias y profesionales que se mudan a Chile.',
    'en-US': 'Apply to join D&M Integra Chile’s B2B partner network and serve relocating families and professionals in Chile.',
    'fr-FR': 'Inscrivez votre entreprise au réseau de partenaires B2B de D&M Integra Chile pour accompagner les expatriés au Chili.',
    'it-IT': 'Candida la tua azienda alla rete partner B2B di D&M Integra Chile per supportare chi si trasferisce in Cile.',
  },
  '/diagnostico': {
    'pt-BR': 'Faça seu diagnóstico migratório gratuito em 2 minutos, salve ou compartilhe com a família e receba sua rota SERMIG ideal.',
    'es-CL': 'Realiza tu diagnóstico migratorio gratuito en 2 minutos, guárdalo o compártelo en familia y conoce tu ruta SERMIG ideal.',
    'en-US': 'Complete your free 2-minute immigration diagnostic and discover your ideal SERMIG visa pathway to Chile.',
    'fr-FR': 'Faites votre diagnostic migratoire gratuit en 2 minutes et identifiez votre parcours SERMIG idéal pour le Chili.',
    'it-IT': 'Completa la tua diagnosi migratoria gratuita in 2 minuti e scopri il percorso SERMIG ideale per il Cile.',
  },
  '/acompanhar': {
    'pt-BR': 'Acesse o Portal do Cliente da D&M Integra Chile para acompanhar documentos, prazos SERMIG e sua chegada ao Chile.',
    'es-CL': 'Accede al Portal del Cliente de D&M Integra Chile para seguir documentos, plazos SERMIG y tu llegada a Chile.',
    'en-US': 'Sign in to the D&M Integra Chile Client Portal to track documents, SERMIG timelines, and your arrival in Chile.',
    'fr-FR': 'Accédez au Portail Client D&M Integra Chile pour suivre vos documents, délais SERMIG et votre arrivée au Chili.',
    'it-IT': 'Accedi al Portale Clienti di D&M Integra Chile per monitorare documenti, tempi SERMIG e il tuo arrivo in Cile.',
  },
};

function RouterView() {
  const { locale, pickLocale } = useLanguage();
  const [currentPath, setCurrentPath] = useState<string>(getInitialPath);

  useEffect(() => {
    const sync = () => {
      // Ignore in-page section anchors (#seja-parceiro, #diretorio-parceiros) so they never trigger 404
      if (window.location.hash && !window.location.hash.startsWith('#/')) {
        return;
      }
      setCurrentPath(getInitialPath());
    };
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  const currentPageTitle = pickLocale(ROUTE_TITLES[currentPath] || ROUTE_TITLES['/']);
  const currentPageDescription = pickLocale(
    ROUTE_DESCRIPTIONS[currentPath] || ROUTE_DESCRIPTIONS['/'],
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const title = currentPageTitle;
    const description = currentPageDescription;
    const canonicalUrl = `${window.location.origin}${currentPath === '/' ? '' : currentPath}`;

    document.title = title;
    const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector<HTMLMetaElement>(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMeta('meta[name="description"]', 'name', 'description', description);
    setMeta('meta[property="og:title"]', 'property', 'og:title', title);
    setMeta('meta[property="og:description"]', 'property', 'og:description', description);
    setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setMeta('meta[property="og:locale"]', 'property', 'og:locale', locale.replace('-', '_'));
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  }, [currentPath, currentPageTitle, currentPageDescription, locale]);

  const navigate = useCallback(
    (target: string) => {
      const [pathPart, queryPart] = target.split('?');
      const next = normalizePath(pathPart);
      const nextFull = queryPart ? `${next}?${queryPart}` : next;
      if (next !== currentPath || queryPart) {
        window.history.pushState({}, '', nextFull);
        setCurrentPath(next);
        if (next === currentPath && queryPart) {
          window.dispatchEvent(new PopStateEvent('popstate'));
        }
        window.dispatchEvent(new CustomEvent('dm:route-change', { detail: { path: nextFull } }));
      }
      if (!queryPart || !queryPart.includes('secao=')) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [currentPath],
  );

  let contentNode: React.ReactNode;

  if (currentPath === '/portal') {
    contentNode = (
      <Suspense fallback={<PageLoader />}>
        <PortalClientePage onNavigate={navigate} />
      </Suspense>
    );
  } else if (currentPath === '/painel') {
    contentNode = (
      <Suspense fallback={<PageLoader />}>
        <PainelPage onNavigate={navigate} />
      </Suspense>
    );
  } else {
    let pageNode: React.ReactNode;
    switch (currentPath) {
      case '/ferramentas':
        pageNode = <FerramentasPage onNavigate={navigate} />;
        break;
      case '/quem-somos':
        pageNode = <QuemSomosPage onNavigate={navigate} />;
        break;
      case '/videos':
        pageNode = <VideosPage onNavigate={navigate} />;
        break;
      case '/parceiros':
        pageNode = <ParceirosPage onNavigate={navigate} />;
        break;
      case '/seja-parceiro':
        pageNode = <SejaParceiroPage onNavigate={navigate} />;
        break;
      case '/diagnostico':
        pageNode = <DiagnosticoPage onNavigate={navigate} />;
        break;
      case '/acompanhar':
        pageNode = <AuthGatePage mode="cliente" onNavigate={navigate} />;
        break;
      case '/entrar-equipe':
        pageNode = <AuthGatePage mode="equipe" onNavigate={navigate} />;
        break;
      case '/logos':
      case '/kit-logos':
        pageNode = <LogosPage onNavigate={navigate} />;
        break;
      case '/':
        pageNode = <HomePage onNavigate={navigate} />;
        break;
      default:
        pageNode = <NotFoundView onNavigate={navigate} />;
        break;
    }

    contentNode = (
      <PublicLayout currentPath={currentPath} onNavigate={navigate}>
        <Suspense fallback={<PageLoader />}>{pageNode}</Suspense>
      </PublicLayout>
    );
  }

  return (
    <>
      <RouteAnalyticsTracker currentPath={currentPath} pageTitle={currentPageTitle} />
      {contentNode}
    </>
  );
}

export default function App() {
  useEffect(() => {
    installGlobalErrorHandlers();
  }, []);

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <LanguageProvider>
          <AppProvider>
            <RouterView />
            <AiServiceHealthMonitor variant="banner" />
            <OfflineIndicator />
            <GlobalErrorToast />
          </AppProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

