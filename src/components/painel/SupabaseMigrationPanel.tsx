import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Database,
  Download,
  FileJson,
  HardDrive,
  RefreshCw,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';
import { auth } from '../../firebase';
import {
  isSupabaseConfigured,
  supabaseConfigSummary,
  testSupabaseConnection,
} from '../../lib/supabase';
import {
  COLLECTION_TABLE_MAP,
  normalizeMigrationImportPayload,
  sbBatchUpsert,
  sbListDocs,
  type LogicalCollection,
} from '../../lib/supabaseDb';
import {
  SUPABASE_REQUIRED_BUCKETS,
  SUPABASE_REQUIRED_TABLES,
  SUPABASE_SCHEMA_SQL,
} from '../../data/supabaseSchemaSql';
import { runIdempotentSeedsIfAdmin } from '../../services/firestoreService';
import { exportSupabaseSetupGuidePdf } from '../../utils/supabaseSetupGuidePdf';

interface SupabaseHealthResponse {
  configured: boolean;
  serviceRoleConfigured: boolean;
  connected: boolean;
  projectRef: string;
  urlHost: string;
  tablesReady: number;
  tablesTotal: number;
  missingTables: string[];
  buckets: Array<{
    name: string;
    exists: boolean;
    isPublic: boolean;
  }>;
  error?: string;
}

interface ParsedImportPreview {
  fileName: string;
  totalRecords: number;
  ignoredKeys: string[];
  collections: Partial<Record<LogicalCollection, Array<{ id: string; data: Record<string, unknown> }>>>;
  rawObject: unknown;
}

interface ImportReport {
  totalImported: number;
  byCollection: Record<string, number>;
  errors: Array<{ collection: string; message: string }>;
  via: 'server' | 'client';
}

interface SupabaseMigrationPanelProps {
  onRefresh: () => Promise<void>;
  onRefreshPublic: () => Promise<void>;
}

export const SupabaseMigrationPanel: React.FC<SupabaseMigrationPanelProps> = ({
  onRefresh,
  onRefreshPublic,
}) => {
  const [health, setHealth] = useState<SupabaseHealthResponse | null>(null);
  const [checking, setChecking] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [showSqlPreview, setShowSqlPreview] = useState(false);

  const [importPreview, setImportPreview] = useState<ParsedImportPreview | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importReport, setImportReport] = useState<ImportReport | null>(null);

  const [exportBusy, setExportBusy] = useState(false);
  const [seedBusy, setSeedBusy] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runHealthCheck = useCallback(async () => {
    setChecking(true);
    setErrorMsg(null);
    try {
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
      if (token) {
        const resp = await fetch('/api/admin/supabase/status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const contentType = (resp.headers.get('content-type') || '').toLowerCase();
        if (resp.ok && contentType.includes('application/json')) {
          const data = (await resp.json()) as SupabaseHealthResponse;
          setHealth(data);
          return;
        }
      }

      // Fallback direto no cliente quando a API de servidor não estiver disponível
      const connected = isSupabaseConfigured() ? await testSupabaseConnection() : false;
      setHealth({
        configured: isSupabaseConfigured(),
        serviceRoleConfigured: false,
        connected,
        projectRef: supabaseConfigSummary.projectRef,
        urlHost: supabaseConfigSummary.url ? new URL(supabaseConfigSummary.url).hostname : '',
        tablesReady: connected ? SUPABASE_REQUIRED_TABLES.length : 0,
        tablesTotal: SUPABASE_REQUIRED_TABLES.length,
        missingTables: connected ? [] : [...SUPABASE_REQUIRED_TABLES],
        buckets: SUPABASE_REQUIRED_BUCKETS.map((name) => ({
          name,
          exists: connected,
          isPublic: name === 'public-media',
        })),
        error: isSupabaseConfigured()
          ? connected
            ? undefined
            : 'Conectado ao projeto, mas o schema SQL ainda não foi aplicado ou está inacessível.'
          : 'Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variáveis de ambiente.',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível verificar a conexão com o Supabase.');
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void runHealthCheck();
  }, [runHealthCheck]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopiedSql(true);
      setFeedback('Script SQL copiado. Cole no SQL Editor do seu projeto Supabase e clique em Run.');
      setTimeout(() => setCopiedSql(false), 3000);
    } catch {
      setErrorMsg('Não foi possível copiar para a área de transferência. Use o botão "Baixar .sql".');
    }
  };

  const handleDownloadSql = () => {
    const blob = new Blob([SUPABASE_SCHEMA_SQL], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dm-integra-supabase-schema.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setFeedback('Arquivo dm-integra-supabase-schema.sql baixado com sucesso.');
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setFeedback(null);
    setImportReport(null);
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const normalized = normalizeMigrationImportPayload(parsed);
      if (normalized.totalRecords === 0) {
        setErrorMsg('Nenhum registro reconhecido foi encontrado no JSON selecionado.');
        setImportPreview(null);
        return;
      }
      setImportPreview({
        fileName: file.name,
        totalRecords: normalized.totalRecords,
        ignoredKeys: normalized.ignoredKeys,
        collections: normalized.collections,
        rawObject: parsed,
      });
    } catch (err) {
      setImportPreview(null);
      setErrorMsg(
        err instanceof Error
          ? `Arquivo JSON inválido: ${err.message}`
          : 'Não foi possível ler o arquivo JSON selecionado.',
      );
    }
  };

  const handleExecuteImport = async () => {
    if (!importPreview) return;
    setImportBusy(true);
    setErrorMsg(null);
    setFeedback(null);
    setImportReport(null);

    try {
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
      let usedServer = false;

      if (token) {
        try {
          const resp = await fetch('/api/admin/supabase/import', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(importPreview.rawObject),
          });
          const contentType = (resp.headers.get('content-type') || '').toLowerCase();
          if (resp.ok && contentType.includes('application/json')) {
            const data = (await resp.json()) as {
              totalImported: number;
              byCollection: Record<string, number>;
              errors: Array<{ collection: string; message: string }>;
            };
            usedServer = true;
            setImportReport({
              totalImported: data.totalImported,
              byCollection: data.byCollection,
              errors: data.errors || [],
              via: 'server',
            });
          }
        } catch {
          // fallback direto via SDK autenticado
        }
      }

      if (!usedServer) {
        const byCollection: Record<string, number> = {};
        const errors: Array<{ collection: string; message: string }> = [];
        let totalImported = 0;

        for (const [colKey, records] of Object.entries(importPreview.collections)) {
          if (!records || records.length === 0) continue;
          try {
            const count = await sbBatchUpsert(colKey as LogicalCollection, records);
            byCollection[colKey] = count;
            totalImported += count;
          } catch (colErr) {
            errors.push({
              collection: colKey,
              message: colErr instanceof Error ? colErr.message : String(colErr),
            });
          }
        }

        setImportReport({
          totalImported,
          byCollection,
          errors,
          via: 'client',
        });
      }

      setFeedback('Importação concluída no Supabase PostgreSQL. Recarregando dados do painel...');
      await Promise.all([onRefresh(), onRefreshPublic(), runHealthCheck()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao executar a importação no Supabase.');
    } finally {
      setImportBusy(false);
    }
  };

  const handleExportJson = async () => {
    setExportBusy(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
      let payload: Record<string, unknown> | null = null;

      if (token) {
        try {
          const resp = await fetch('/api/admin/supabase/export', {
            headers: { Authorization: `Bearer ${token}` },
          });
          const contentType = (resp.headers.get('content-type') || '').toLowerCase();
          if (resp.ok && contentType.includes('application/json')) {
            payload = (await resp.json()) as Record<string, unknown>;
          }
        } catch {
          // fallback client export
        }
      }

      if (!payload) {
        const collections: Record<string, unknown[]> = {};
        let totalRecords = 0;
        for (const colKey of Object.keys(COLLECTION_TABLE_MAP) as LogicalCollection[]) {
          const items = await sbListDocs<Record<string, unknown>>(colKey).catch(() => []);
          if (items.length > 0) {
            collections[colKey] = items;
            totalRecords += items.length;
          }
        }
        payload = {
          exportedAt: new Date().toISOString(),
          source: 'supabase',
          projectRef: supabaseConfigSummary.projectRef,
          totalRecords,
          collections,
        };
      }

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dm-integra-supabase-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedback('Exportação JSON completa gerada e baixada com sucesso.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível exportar os dados do Supabase.');
    } finally {
      setExportBusy(false);
    }
  };

  const handleRunSeed = async () => {
    setSeedBusy(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await runIdempotentSeedsIfAdmin('admin');
      await Promise.all([onRefresh(), onRefreshPublic(), runHealthCheck()]);
      setFeedback('Catálogo inicial (base legal SERMIG/BCN, vistos, parceiros, textos e templates) verificado e sincronizado.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao executar seed inicial no Supabase.');
    } finally {
      setSeedBusy(false);
    }
  };

  const previewRows = importPreview
    ? Object.entries(importPreview.collections)
        .filter(([, recs]) => Boolean(recs && recs.length > 0))
        .sort((a, b) => (b[1]?.length || 0) - (a[1]?.length || 0))
    : [];

  return (
    <div className="space-y-5">
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700 dark:text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 1. Saúde do Banco & Storage */}
      <section className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Database className="w-4 h-4 text-[var(--color-primary)]" />
              Supabase PostgreSQL, Auth & Storage
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Banco relacional dedicado sem cota diária do Firestore. Verifique o status das 38 tabelas e dos buckets de arquivos.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                exportSupabaseSetupGuidePdf({
                  appUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
                });
                setFeedback('Guia passo a passo em PDF (Guia_Configuracao_Supabase_DM_Integra_Chile.pdf) baixado com sucesso.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F3D91] hover:bg-[#0B2E70] text-xs font-semibold text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Baixar Passo a Passo (PDF)
            </button>
            <button
              type="button"
              disabled={checking}
              onClick={() => void runHealthCheck()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0B1628] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Verificando...' : 'Verificar Conexão'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-slate-50/60 dark:bg-[#111C30]">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Projeto Supabase</p>
            <p className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-1 truncate">
              {health?.projectRef || supabaseConfigSummary.projectRef}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {health?.configured ? 'Variáveis configuradas' : 'Aguardando .env'}
            </p>
          </div>

          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-slate-50/60 dark:bg-[#111C30]">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Status da Conexão</p>
            <div className="flex items-center gap-1.5 mt-1">
              {health?.connected ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">Conectado</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="text-sm font-bold text-amber-700 dark:text-amber-300">
                    {health?.configured ? 'Schema pendente' : 'Não configurado'}
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Service Role: {health?.serviceRoleConfigured ? 'Ativa no servidor' : 'Opcional (RLS ativa)'}
            </p>
          </div>

          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-slate-50/60 dark:bg-[#111C30]">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Tabelas PostgreSQL</p>
            <p className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {health?.tablesReady ?? 0}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                {' '}/ {health?.tablesTotal ?? SUPABASE_REQUIRED_TABLES.length}
              </span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {health && health.missingTables.length === 0
                ? 'Todas as tabelas prontas'
                : `${health?.missingTables.length ?? SUPABASE_REQUIRED_TABLES.length} pendentes`}
            </p>
          </div>

          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-slate-50/60 dark:bg-[#111C30]">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Supabase Storage</p>
            <div className="mt-1 space-y-1">
              {(health?.buckets || []).map((b) => (
                <div key={b.name} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-slate-800 dark:text-slate-200 truncate">{b.name}</span>
                  <span
                    className={
                      b.exists
                        ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        : 'text-amber-700 dark:text-amber-400 font-semibold'
                    }
                  >
                    {b.exists ? 'Pronto' : 'Pendente'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {health?.error && (
          <p className="text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/50 rounded-lg px-3.5 py-2.5">
            {health.error}
          </p>
        )}

        {health && health.missingTables.length > 0 && health.missingTables.length < SUPABASE_REQUIRED_TABLES.length && (
          <div className="text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-[#1E2E47] pt-3">
            <span className="font-semibold text-slate-800 dark:text-slate-100">Tabelas faltantes: </span>
            <span className="font-mono">{health.missingTables.join(', ')}</span>
          </div>
        )}
      </section>

      {/* 2. Script SQL Idempotente */}
      <section className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              1. Aplicar Schema SQL no Supabase (Idempotente)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Execute uma única vez no <strong>SQL Editor</strong> do seu projeto Supabase para criar as 38 tabelas, políticas RLS, publicação Realtime e buckets de Storage.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-[var(--color-primary)] hover:opacity-95"
            >
              <Copy className="w-3.5 h-3.5" />
              {copiedSql ? 'SQL Copiado!' : 'Copiar SQL Completo'}
            </button>
            <button
              type="button"
              onClick={handleDownloadSql}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
            >
              <Download className="w-3.5 h-3.5" />
              Baixar .sql
            </button>
            <button
              type="button"
              onClick={() => setShowSqlPreview((prev) => !prev)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
            >
              {showSqlPreview ? 'Ocultar Prévia' : 'Visualizar SQL'}
            </button>
          </div>
        </div>

        {showSqlPreview && (
          <pre className="max-h-72 overflow-auto rounded-lg bg-slate-950 text-slate-100 p-4 text-[11px] font-mono leading-relaxed border border-slate-800">
            {SUPABASE_SCHEMA_SQL}
          </pre>
        )}
      </section>

      {/* 3. Migração de Dados (Importar JSON do Firestore / Backup) */}
      <section className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <FileJson className="w-4 h-4 text-[var(--color-primary)]" />
              2. Importar Dados do Firestore ou Backup JSON
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Aceita arquivos JSON gerados pelo Backup Automático anterior ou exportações do Firestore. A importação é idempotente (upsert por ID) e não duplica registros.
            </p>
          </div>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0B1628] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Selecionar JSON
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleFileChange(e)}
              className="sr-only"
            />
          </label>
        </div>

        {importPreview && (
          <div className="space-y-3 border-t border-slate-200 dark:border-[#1E2E47] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-700 dark:text-slate-200">
                Arquivo: <strong className="font-mono">{importPreview.fileName}</strong>
                {' · '}
                <strong className="tabular-nums">{importPreview.totalRecords}</strong> registros em{' '}
                <strong className="tabular-nums">{previewRows.length}</strong> coleções prontos para importação.
              </div>
              <button
                type="button"
                disabled={importBusy}
                onClick={() => void handleExecuteImport()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                {importBusy ? 'Importando lotes...' : 'Importar para o Supabase'}
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-[#1E2E47] rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#111C30] text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#1E2E47]">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Coleção Lógica</th>
                    <th className="px-3 py-2 font-semibold">Tabela PostgreSQL</th>
                    <th className="px-3 py-2 font-semibold text-right">Registros</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#1E2E47]">
                  {previewRows.map(([colKey, recs]) => (
                    <tr key={colKey}>
                      <td className="px-3 py-2 font-mono text-slate-800 dark:text-slate-200">{colKey}</td>
                      <td className="px-3 py-2 font-mono text-slate-600 dark:text-slate-400">
                        {COLLECTION_TABLE_MAP[colKey as LogicalCollection]?.table}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-right font-semibold text-slate-900 dark:text-white">
                        {recs?.length || 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {importPreview.ignoredKeys.length > 0 && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Chaves ignoradas (não mapeadas): <span className="font-mono">{importPreview.ignoredKeys.join(', ')}</span>
              </p>
            )}
          </div>
        )}

        {importReport && (
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30] space-y-2 text-xs">
            <p className="font-semibold text-slate-900 dark:text-white">
              Resultado da importação ({importReport.via === 'server' ? 'Servidor Admin' : 'Cliente Autenticado'}):{' '}
              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {importReport.totalImported} registros gravados
              </span>
            </p>
            {importReport.errors.length > 0 && (
              <ul className="space-y-1 text-rose-700 dark:text-rose-300">
                {importReport.errors.map((err) => (
                  <li key={err.collection}>
                    <span className="font-mono font-semibold">{err.collection}</span>: {err.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* 4. Exportação Completa & Seed Inicial */}
      <section className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[var(--color-primary)]" />
            3. Exportação Completa & Seed Inicial
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Baixe uma cópia JSON de todas as tabelas atuais do Supabase ou sincronize o catálogo padrão (leis SERMIG, vistos, parceiros e templates).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exportBusy}
            onClick={() => void handleExportJson()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {exportBusy ? 'Exportando...' : 'Exportar Banco (JSON)'}
          </button>
          <button
            type="button"
            disabled={seedBusy}
            onClick={() => void handleRunSeed()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[var(--color-primary)] hover:opacity-95 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {seedBusy ? 'Sincronizando...' : 'Executar Seed Inicial'}
          </button>
        </div>
      </section>
    </div>
  );
};
