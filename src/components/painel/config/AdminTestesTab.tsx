import React from 'react';
import { CheckCircle2, Play, RotateCcw, Trash2, XCircle } from 'lucide-react';
import type { DiagnosticRuleVersion } from '../../../types/domain';
import {
  AI_CACHE_TTL_BY_ENDPOINT,
  clearAiIndexedDbCache,
  purgeExpiredAiCache,
  type AiCacheSummary,
} from '../../../utils/aiIndexedDbCache';

export interface DiagnosticTestProfileResult {
  id: number;
  nome: string;
  pass: boolean;
  esperado: string;
  obtido: string;
}

export interface AdminTestesTabProps {
  activeDiagnosticRules: DiagnosticRuleVersion;
  testResults: DiagnosticTestProfileResult[] | null;
  aiCacheSummary: AiCacheSummary | null;
  aiCacheBusy: boolean;
  onRun30Profiles: () => void;
  onSetAiCacheBusy: (busy: boolean) => void;
  onLoadAiCacheSummary: () => Promise<void>;
  onFeedback: (message: string) => void;
}

export const AdminTestesTab: React.FC<AdminTestesTabProps> = ({
  activeDiagnosticRules,
  testResults,
  aiCacheSummary,
  aiCacheBusy,
  onRun30Profiles,
  onSetAiCacheBusy,
  onLoadAiCacheSummary,
  onFeedback,
}) => (
  <div className="space-y-5">
    <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Verificação do Motor de Diagnóstico (30 Perfis Obrigatórios)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Valida Mercosul, turista sem vínculo, humanitário, flags isoladas, opção consultor, menor, casal, contradições, passaporte vencido, prorrogação/definitiva e regressão de regra.
          </p>
        </div>
        <button
          type="button"
          onClick={onRun30Profiles}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white shrink-0"
          style={{ backgroundColor: 'var(--color-primary)' }}
        >
          <Play className="w-3.5 h-3.5" />
          Executar 30 Testes Agora
        </button>
      </div>

      {testResults && (
        <div className="space-y-3">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs font-semibold text-slate-800 dark:text-slate-100">
            Resultado: {testResults.filter((r) => r.pass).length} / {testResults.length} aprovado(s) (versão ativa: {activeDiagnosticRules.versao})
          </div>
          <div className="divide-y divide-slate-200 dark:divide-[#1E2E47] border border-slate-200 dark:border-[#1E2E47] rounded-xl">
            {testResults.map((r) => (
              <div key={r.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5 min-w-0">
                  {r.pass ? (
                    <CheckCircle2 className="w-4 h-4 text-[#1E7E34] dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#C82333] dark:text-red-400 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      #{r.id} — {r.nome}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">
                      <strong>Esperado:</strong> {r.esperado}
                    </p>
                    <p className="text-slate-700 dark:text-slate-200">
                      <strong>Obtido:</strong> {r.obtido}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded border font-bold shrink-0 self-start sm:self-center ${
                    r.pass
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-[#1E7E34] dark:text-emerald-400'
                      : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400'
                  }`}
                >
                  {r.pass ? 'APROVADO' : 'REPROVADO'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>

    <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Cache Local de Consultas de IA (IndexedDB)</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Armazena respostas válidas da IA no navegador por hash SHA-256 dos dados enviados, com expiração automática por funcionalidade e sem consumir cota do Firestore.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={aiCacheBusy}
            onClick={async () => {
              onSetAiCacheBusy(true);
              try {
                const removed = await purgeExpiredAiCache();
                await onLoadAiCacheSummary();
                onFeedback(
                  removed > 0
                    ? `${removed} entrada(s) expirada(s) removida(s) do cache local de IA.`
                    : 'Nenhuma entrada expirada encontrada no cache local de IA.',
                );
              } finally {
                onSetAiCacheBusy(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238] disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Limpar Expirados
          </button>
          <button
            type="button"
            disabled={aiCacheBusy}
            onClick={async () => {
              onSetAiCacheBusy(true);
              try {
                const removed = await clearAiIndexedDbCache({ resetStats: true });
                await onLoadAiCacheSummary();
                onFeedback(`Cache local de IA limpo (${removed} entrada(s) removida(s)).`);
              } finally {
                onSetAiCacheBusy(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 dark:border-red-800/60 text-xs font-semibold text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Limpar Todo o Cache
          </button>
        </div>
      </div>

      {aiCacheSummary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
            <p className="text-slate-500 dark:text-slate-400">Consultas em Cache</p>
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">{aiCacheSummary.activeEntries}</p>
            <p className="text-[11px] text-slate-400">
              {aiCacheSummary.expiredEntries} expirada(s) · {aiCacheSummary.storageBackend === 'indexeddb' ? 'IndexedDB' : 'Memória'}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
            <p className="text-slate-500 dark:text-slate-400">Chamadas Economizadas</p>
            <p className="text-lg font-bold text-[#1E7E34] dark:text-emerald-400 tabular-nums">{aiCacheSummary.savedCalls}</p>
            <p className="text-[11px] text-slate-400">
              {aiCacheSummary.hits + aiCacheSummary.misses > 0
                ? `${Math.round((aiCacheSummary.hits / (aiCacheSummary.hits + aiCacheSummary.misses)) * 100)}% taxa de reaproveitamento`
                : 'Sem consultas registradas'}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
            <p className="text-slate-500 dark:text-slate-400">Espaço Utilizado</p>
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {(aiCacheSummary.totalBytes / 1024).toFixed(1)} KB
            </p>
            <p className="text-[11px] text-slate-400">Limite LRU: 180 entradas</p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
            <p className="text-slate-500 dark:text-slate-400">Política de Segurança</p>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1">Isolado por usuário</p>
            <p className="text-[11px] text-slate-400">Fallbacks de regras nunca entram em cache</p>
          </div>
        </div>
      )}

      <div className="overflow-x-auto max-w-full border border-slate-200 dark:border-[#1E2E47] rounded-lg">
        <table className="w-full min-w-[520px] text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-[#111C30] border-b border-slate-200 dark:border-[#1E2E47] text-slate-500 dark:text-slate-400">
              <th className="py-2.5 px-3 font-semibold">Endpoint de IA</th>
              <th className="py-2.5 px-3 font-semibold">Expiração (TTL)</th>
              <th className="py-2.5 px-3 font-semibold text-right">Entradas Ativas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-[#1E2E47]">
            {Object.entries(AI_CACHE_TTL_BY_ENDPOINT).map(([ep, ttlMs]) => (
              <tr key={ep}>
                <td className="py-2 px-3 font-mono text-slate-800 dark:text-slate-100">{ep}</td>
                <td className="py-2 px-3 text-slate-600 dark:text-slate-300 tabular-nums">{Math.round(ttlMs / (60 * 60 * 1000))}h</td>
                <td className="py-2 px-3 text-right font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {aiCacheSummary?.byEndpoint[ep] || 0}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </div>
);
