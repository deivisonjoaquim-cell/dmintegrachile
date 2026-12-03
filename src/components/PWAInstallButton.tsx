import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'footer' | 'portal';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { canInstall, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!canInstall && !isIOS)) return null;

  const handleClick = async () => {
    if (canInstall) {
      await install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  const buttonClass =
    variant === 'footer'
      ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors whitespace-nowrap'
      : variant === 'portal'
        ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#162238] transition-colors whitespace-nowrap shrink-0'
        : 'inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFBFD] dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F4F8] dark:hover:bg-[#162238] transition-colors whitespace-nowrap shrink-0';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title="Instalar aplicativo D&M Integra Chile no seu dispositivo"
        className={buttonClass}
      >
        {variant === 'header' ? (
          <Smartphone className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
        ) : (
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span>Instalar App</span>
      </button>

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Como instalar o aplicativo no iPhone ou iPad"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0F3D91] dark:text-[#60A5FA]">
                  Aplicativo iOS / Safari
                </p>
                <h3 className="text-base font-bold text-[#0B1628] dark:text-white mt-0.5">
                  Instalar D&amp;M Integra na Tela Inicial
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Fechar instruções"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed list-decimal list-inside">
              <li>
                Toque no ícone <strong>Compartilhar</strong>{' '}
                <Share className="inline w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] -mt-0.5" /> na barra inferior do Safari.
              </li>
              <li>
                Role a lista e escolha <strong>&ldquo;Adicionar à Tela de Início&rdquo;</strong>.
              </li>
              <li>
                Toque em <strong>Adicionar</strong> no canto superior direito para acessar como aplicativo.
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-lg bg-[#0B1628] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:opacity-95 transition-opacity"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};
