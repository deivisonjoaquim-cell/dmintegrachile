import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[85] max-w-[92vw] px-4 py-2.5 rounded-xl bg-[#0B1628] dark:bg-[#111C30] border border-amber-400/50 text-white shadow-xl flex items-center gap-2.5 text-xs no-print"
    >
      <WifiOff className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
      <span>
        <strong>Modo offline:</strong> os simuladores e conteúdos salvos em cache seguem disponíveis.
      </span>
    </div>
  );
};
