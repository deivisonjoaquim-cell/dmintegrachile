import React from 'react';
import { AlertTriangle, History, Play, Sliders, Trash2, UploadCloud } from 'lucide-react';
import type {
  DiagnosticRuleItem,
  DiagnosticRuleVersion,
  LegalSource,
} from '../../../types/domain';
import { formatDateBR } from '../../../utils/formatters';

interface AdminRegrasTabProps {
  activeDiagnosticRules: DiagnosticRuleVersion;
  draftRules: DiagnosticRuleVersion;
  setDraftRules: React.Dispatch<React.SetStateAction<DiagnosticRuleVersion>>;
  draftHash: string;
  draftTestGate: {
    testedHash: string;
    allPassed: boolean;
    results: {
      id: number;
      nome: string;
      pass: boolean;
      esperado: string;
      obtido: string;
      detalhe: string;
    }[];
  } | null;
  publishingRules: boolean;
  staleLegalAlerts: { ruleName: string; sourceTitle: string; motivo: string }[];
  impactPreview: { changedTop: number; avgDelta: string };
  legalSources: LegalSource[];
  ruleVersions: DiagnosticRuleVersion[];
  handleRunDraftTests: () => void;
  handlePublishRules: () => Promise<void>;
  updateDraftRuleItem: (ruleId: string, patch: Partial<DiagnosticRuleItem>) => void;
  setAdminDeleteTarget: (target: {
    kind: 'user' | 'ruleVersion';
    id: string;
    label: string;
    item: any;
  }) => void;
}

export const AdminRegrasTab: React.FC<AdminRegrasTabProps> = ({
  activeDiagnosticRules,
  draftRules,
  setDraftRules,
  draftHash,
  draftTestGate,
  publishingRules,
  staleLegalAlerts,
  impactPreview,
  legalSources,
  ruleVersions,
  handleRunDraftTests,
  handlePublishRules,
  updateDraftRuleItem,
  setAdminDeleteTarget,
}) => {
  return (
    <div className="space-y-6">
      {staleLegalAlerts.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 space-y-2 text-xs text-amber-950 dark:text-amber-300">
          <p className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-300" />
            Alerta de Revisão Normativa ({staleLegalAlerts.length} norma(s) ligada(s) às regras)
          </p>
          <ul className="space-y-1">
            {staleLegalAlerts.map((al, i) => (
              <li key={i}>
                <strong>{al.ruleName}</strong> → {al.sourceTitle}: {al.motivo}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[var(--color-primary)]" />
              Editor Estruturado das Regras do Diagnóstico (Ativa: {activeDiagnosticRules.versao})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Edite pesos, notas base e justificativas sem código. A publicação é liberada somente
              após aprovação nos 30 testes.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRunDraftTests}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238]"
            >
              <Play className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              Rodar 30 Testes neste Rascunho
            </button>
            <button
              type="button"
              disabled={
                publishingRules ||
                !draftTestGate ||
                draftTestGate.testedHash !== draftHash ||
                !draftTestGate.allPassed
              }
              onClick={() => void handlePublishRules()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-40"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              <UploadCloud className="w-3.5 h-3.5" />
              {publishingRules ? 'Publicando...' : 'Publicar Nova Versão'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Nova Versão *
            </label>
            <input
              value={draftRules.versao}
              onChange={(e) => setDraftRules({ ...draftRules, versao: e.target.value })}
              placeholder="Ex.: v2.2"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Resumo da Mudança (Auditoria)
            </label>
            <input
              value={draftRules.resumoMudanca}
              onChange={(e) => setDraftRules({ ...draftRules, resumoMudanca: e.target.value })}
              placeholder="Ex.: Ajuste de pontuação Mercosul / tabela de honorários"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422]"
            />
          </div>
          <div className="p-2.5 rounded-lg bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Pré-visualização de impacto (30 perfis)
            </p>
            <p className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {impactPreview.changedTop} troca(s) de líder · Δ médio {impactPreview.avgDelta} pts
            </p>
          </div>
        </div>

        {draftTestGate && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              draftTestGate.testedHash !== draftHash
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-300'
                : draftTestGate.allPassed
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-300'
                  : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400'
            }`}
          >
            <span className="font-semibold">
              {draftTestGate.testedHash !== draftHash
                ? 'Rascunho alterado após o último teste — execute novamente os 30 testes para liberar a publicação.'
                : draftTestGate.allPassed
                  ? 'Portão de qualidade aprovado: 30/30 testes passaram! Publicação liberada.'
                  : `Publicação bloqueada: ${draftTestGate.results.filter((r) => !r.pass).length} teste(s) falhou(aram).`}
            </span>
          </div>
        )}

        <div className="space-y-3">
          {draftRules.regras.map((rule) => (
            <div
              key={rule.id}
              className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50/50 dark:bg-[#111C30]/50 space-y-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-[#1E2E47] font-bold text-slate-800 dark:text-slate-100">
                    {rule.codigo}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{rule.nome}</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    ({rule.condicao} → {rule.categoriaAlvo})
                  </span>
                </div>
                <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rule.ativa}
                    onChange={(e) => updateDraftRuleItem(rule.id, { ativa: e.target.checked })}
                  />
                  Regra ativa
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Nota Base (0-100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={rule.notaBase}
                    onChange={(e) =>
                      updateDraftRuleItem(rule.id, { notaBase: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Ajuste (-50 a +30)
                  </label>
                  <input
                    type="number"
                    min={-50}
                    max={30}
                    value={rule.ajusteNota}
                    onChange={(e) =>
                      updateDraftRuleItem(rule.id, { ajusteNota: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Norma vinculada (Biblioteca Legal)
                  </label>
                  <select
                    value={rule.legalSourceId || ''}
                    onChange={(e) =>
                      updateDraftRuleItem(rule.id, { legalSourceId: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422]"
                  >
                    <option value="">Sem vínculo direto</option>
                    {legalSources.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.titulo} ({s.statusVigencia})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Explicação para o cliente
                  </label>
                  <input
                    value={rule.explicacaoCliente}
                    onChange={(e) =>
                      updateDraftRuleItem(rule.id, { explicacaoCliente: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Explicação técnica do consultor
                  </label>
                  <input
                    value={rule.explicacaoTecnica}
                    onChange={(e) =>
                      updateDraftRuleItem(rule.id, { explicacaoTecnica: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422]"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-6 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <History className="w-4 h-4 text-[var(--color-primary)]" />
          Histórico de Versões Publicadas ({ruleVersions.length})
        </h3>
        <div className="divide-y divide-slate-200 dark:divide-[#1E2E47] text-xs">
          {ruleVersions.map((v) => (
            <div key={v.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold text-slate-900 dark:text-slate-100">{v.versao}</span>{' '}
                {v.ativa && (
                  <span className="ml-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-[#1E7E34] dark:text-emerald-400 font-bold text-[10px]">
                    ATIVA
                  </span>
                )}
                <p className="text-slate-600 dark:text-slate-300 mt-0.5">{v.resumoMudanca}</p>
              </div>
              <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 text-right">
                <div>
                  <p>{v.publicadoPor}</p>
                  <p>{formatDateBR(v.dataPublicacao)}</p>
                </div>
                {!v.ativa && ruleVersions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAdminDeleteTarget({
                        kind: 'ruleVersion',
                        id: v.id,
                        label: `versão de regras "${v.versao}"`,
                        item: v,
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 dark:border-red-800/60 font-semibold text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60"
                  >
                    <Trash2 className="w-3 h-3" />
                    Excluir
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
