import React from 'react';
import { Loader2, Square } from 'lucide-react';
import type { BatchProgressState } from './b2bHelpers';

export interface B2BBatchProgressBarProps {
  batchProgress: BatchProgressState;
  onStop: () => void;
}

export const B2BBatchProgressBar: React.FC<B2BBatchProgressBarProps> = ({ batchProgress, onStop }) => {
  const pct =
    batchProgress.total > 0 ? Math.min(100, Math.round((batchProgress.current / batchProgress.total) * 100)) : 0;

  return (
    <div className="rounded-xl border border-[#C9A86A]/60 bg-amber-50/70 dark:bg-[#131F35] px-4 py-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Loader2 className="w-4 h-4 animate-spin text-[#8C6D14] dark:text-[#E5C77B] shrink-0" />
          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{batchProgress.label}</span>
          <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            {batchProgress.current}/{batchProgress.total}
          </span>
        </div>
        <button
          type="button"
          onClick={onStop}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-[#0D1422] text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap"
        >
          <Square className="w-3 h-3 fill-current" />
          Parar automação
        </button>
      </div>
      <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-[#1E2E47] overflow-hidden">
        <div className="h-full bg-[#0B1F33] dark:bg-[#C9A86A] transition-all duration-200" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
        <span>{batchProgress.detail}</span>
        <span className="font-mono tabular-nums">
          {batchProgress.succeeded} concluído(s)
          {batchProgress.failed > 0 ? ` · ${batchProgress.failed} falha(s)` : ''}
        </span>
      </div>
    </div>
  );
};
