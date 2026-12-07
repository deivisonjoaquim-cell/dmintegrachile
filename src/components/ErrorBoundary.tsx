import React from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';
import { reportAppError, translateAppError } from '../services/errorService';
import { isDomTranslationMutationError } from '../utils/browserTranslateGuard';
import { pickLocaleCopy, resolveSiteLocale, type SiteLocale } from '../utils/i18n';
import { BrandRibbon } from './BrandLogo';

interface State {
  hasError: boolean;
  isDomTranslateError: boolean;
  title: string;
  message: string;
  actionHint?: string;
  recoveryKey: number;
  autoRecoveryAttempts: number;
}

const MAX_AUTO_DOM_RECOVERIES = 2;

function getCurrentDocumentLocale(): SiteLocale {
  if (typeof document !== 'undefined' && document.documentElement?.lang) {
    return resolveSiteLocale(document.documentElement.lang);
  }
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem('dm_site_locale');
      if (saved) return resolveSiteLocale(saved);
    } catch {
      // ignore storage restriction
    }
  }
  return 'pt-BR';
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      isDomTranslateError: false,
      title: 'Algo precisa de atenção',
      message: '',
      recoveryKey: 0,
      autoRecoveryAttempts: 0,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    const isDomTranslateError = isDomTranslationMutationError(error);
    const translated = translateAppError(error, { source: 'ErrorBoundary' });
    return {
      hasError: true,
      isDomTranslateError,
      title: translated.title || 'Algo precisa de atenção',
      message: translated.message || 'Ocorreu um erro inesperado na interface.',
      actionHint: translated.actionHint,
    };
  }

  componentDidCatch(error: Error): void {
    const isDomTranslateError = isDomTranslationMutationError(error);
    if (isDomTranslateError && this.state.autoRecoveryAttempts < MAX_AUTO_DOM_RECOVERIES) {
      // Recuperação silenciosa: remonta a árvore limpa sem exibir tela de erro
      this.setState((prev) => ({
        hasError: false,
        isDomTranslateError: false,
        title: 'Algo precisa de atenção',
        message: '',
        actionHint: undefined,
        recoveryKey: prev.recoveryKey + 1,
        autoRecoveryAttempts: prev.autoRecoveryAttempts + 1,
      }));
      return;
    }
    reportAppError(error, { source: 'ErrorBoundary', silent: true });
  }

  handleRetry = (): void => {
    this.setState((prev) => ({
      hasError: false,
      isDomTranslateError: false,
      title: 'Algo precisa de atenção',
      message: '',
      actionHint: undefined,
      recoveryKey: prev.recoveryKey + 1,
    }));
  };

  render() {
    if (this.state.hasError) {
      const locale = getCurrentDocumentLocale();
      const copy = pickLocaleCopy(locale, {
        'pt-BR': {
          kicker: 'Recuperação Segura',
          domTitle: 'Conflito com tradutor automático do navegador',
          domMessage:
            'O tradutor automático ou uma extensão do navegador alterou elementos da página durante a navegação.',
          domHint:
            'Desative o tradutor automático do navegador e use o seletor nativo de idiomas no topo do site (PT, ES, EN, FR ou IT).',
          retry: 'Tentar novamente',
          reload: 'Recarregar página',
        },
        'es-CL': {
          kicker: 'Recuperación Segura',
          domTitle: 'Conflicto con el traductor automático del navegador',
          domMessage:
            'El traductor automático o una extensión del navegador modificó elementos de la pantalla durante la navegación.',
          domHint:
            'Desactiva la traducción automática del navegador y usa el selector de idiomas nativo en la parte superior (PT, ES, EN, FR o IT).',
          retry: 'Intentar de nuevo',
          reload: 'Recargar página',
        },
        'en-US': {
          kicker: 'Safe Recovery',
          domTitle: 'Browser auto-translate conflict',
          domMessage:
            'Your browser auto-translator or an extension modified page elements while navigating.',
          domHint:
            'Turn off browser auto-translate and use the built-in language selector at the top of the page (PT, ES, EN, FR, or IT).',
          retry: 'Try again',
          reload: 'Reload page',
        },
        'fr-FR': {
          kicker: 'Récupération Sécurisée',
          domTitle: 'Conflit avec le traducteur du navigateur',
          domMessage:
            'Le traducteur automatique ou une extension du navigateur a modifié des éléments de la page.',
          domHint:
            'Désactivez la traduction automatique du navigateur et utilisez le sélecteur de langue natif en haut du site (PT, ES, EN, FR ou IT).',
          retry: 'Réessayer',
          reload: 'Recharger la page',
        },
        'it-IT': {
          kicker: 'Ripristino Sicuro',
          domTitle: 'Conflitto con il traduttore del browser',
          domMessage:
            'Il traduttore automatico o un’estensione del browser ha modificato elementi della pagina.',
          domHint:
            'Disattiva la traduzione automatica del browser e usa il selettore di lingua nativo in alto (PT, ES, EN, FR o IT).',
          retry: 'Riprova',
          reload: 'Ricarica pagina',
        },
      });

      const title = this.state.isDomTranslateError ? copy.domTitle : this.state.title;
      const message = this.state.isDomTranslateError ? copy.domMessage : this.state.message;
      const hint = this.state.isDomTranslateError ? copy.domHint : this.state.actionHint;

      return (
        <div
          translate="no"
          className="notranslate min-h-screen flex items-center justify-center p-6 bg-[var(--color-bg)]"
        >
          <div className="max-w-lg w-full bg-white dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] rounded-2xl overflow-hidden text-center shadow-[0_12px_36px_rgba(11,31,51,0.08)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.4)]">
            <BrandRibbon className="h-[3px] w-full" />
            <div className="p-8 sm:p-10">
              <div className="mx-auto w-12 h-12 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200/80 dark:border-red-800/60 flex items-center justify-center text-[#A61C2B] dark:text-rose-400 mb-4">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <p className="brand-kicker mb-1.5">{copy.kicker}</p>
              <h1 className="font-display text-2xl font-bold text-[#0B1F33] dark:text-white mb-2">{title}</h1>
              <p className="text-sm text-[#4A5A6D] dark:text-slate-300 mb-2 break-words leading-relaxed">{message}</p>
              {hint && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">{hint}</p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
                <button
                  type="button"
                  onClick={this.handleRetry}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-[#0B1F33] dark:text-slate-100 border border-[#DDD6C7] dark:border-[#243E5C] bg-[#FAF9F6] dark:bg-[#11263D] hover:bg-[#F1EDE4] dark:hover:bg-[#183350] transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  {copy.retry}
                </button>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#0B1F33] dark:bg-[#1B4D7A] hover:opacity-95 transition-opacity"
                >
                  <RefreshCw className="w-4 h-4 text-[#E5C76B]" />
                  {copy.reload}
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return <React.Fragment key={this.state.recoveryKey}>{this.props.children}</React.Fragment>;
  }
}
