import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Lock,
  Pin,
  PinOff,
  Play,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  deleteClientBackupAdmin,
  exportClientBackupBundleAdmin,
  fetchBackupPolicyAdmin,
  fetchClientBackupsAdmin,
  runClientDataBackupNow,
  saveBackupPolicyAdmin,
  togglePinClientBackupAdmin,
  verifyClientBackupIntegrityAdmin,
} from '../../services/clientBackupService';
import { translateAppError } from '../../services/errorService';
import type {
  BackupAutomationPolicy,
  BackupIntegrityResult,
  ClientBackupSnapshot,
  UserProfile,
} from '../../types/domain';
import {
  DEFAULT_BACKUP_POLICY,
  formatBackupBytes,
  getCollectionsForBackupPolicy,
} from '../../utils/clientBackupEngine';
import { formatDateTimeBR } from '../../utils/formatters';
import { ConfirmActionModal } from '../ui/DesignSystem';

interface PainelBackupsAutomationProps {
  userProfile: UserProfile;
}

const TRIGGER_LABELS: Record<ClientBackupSnapshot['triggerType'], string> = {
  scheduled_auto: 'Automático (anterior)',
  manual_admin: 'Manual (Admin)',
  cloud_function: 'Servidor (anterior)',
};

const COLLECTION_LABELS: Record<string, string> = {
  clients: 'Clientes',
  dependents: 'Dependentes',
  cases: 'Processos',
  caseDocuments: 'Documentos',
  deadlines: 'Prazos SERMIG',
  viabilityAssessments: 'Pareceres',
  generatedDocuments: 'Contratos/Docs',
  caseFinancials: 'Contratos Fin.',
  financialRecords: 'Financeiro',
};

export const PainelBackupsAutomation: React.FC<PainelBackupsAutomationProps> = ({
  userProfile,
}) => {
  const [policy, setPolicy] = useState<BackupAutomationPolicy>({
    ...DEFAULT_BACKUP_POLICY,
    enabled: false,
  });
  const [backups, setBackups] = useState<ClientBackupSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [runningBackup, setRunningBackup] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [backupNotes, setBackupNotes] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastVerification, setLastVerification] = useState<{
    backupId: string;
    result: BackupIntegrityResult;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClientBackupSnapshot | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [pol, list] = await Promise.all([
        fetchBackupPolicyAdmin(),
        fetchClientBackupsAdmin(),
      ]);
      setPolicy({ ...pol, enabled: false });
      setBackups(list);
    } catch (err) {
      setErrorMsg(translateAppError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const saved = await saveBackupPolicyAdmin({ ...policy, enabled: false }, userProfile);
      setPolicy({ ...saved, enabled: false });
      setFeedback(
        `Configurações de backup manual salvas (retenção de até ${saved.retentionCount} snapshots · financeiro ${saved.includeFinancials ? 'incluído' : 'omitido'}).`,
      );
    } catch (err) {
      setErrorMsg(translateAppError(err).message);
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleRunBackupNow = async () => {
    setRunningBackup(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const outcome = await runClientDataBackupNow({
        triggerType: 'manual_admin',
        actor: userProfile,
        policy: { ...policy, enabled: false },
        notes: backupNotes.trim() || undefined,
      });
      setPolicy({ ...outcome.updatedPolicy, enabled: false });
      setBackupNotes('');
      const refreshed = await fetchClientBackupsAdmin();
      setBackups(refreshed);
      setFeedback(
        `Backup manual ${outcome.manifest.id} concluído com ${outcome.manifest.totalRecords} registro(s) e hash SHA-256 ${outcome.manifest.integrityHashSha256.slice(0, 12)}…`,
      );
    } catch (err) {
      setErrorMsg(translateAppError(err).message);
    } finally {
      setRunningBackup(false);
    }
  };

  const handleVerifyIntegrity = async (snap: ClientBackupSnapshot) => {
    setBusyId(snap.id);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const { result, updatedSnapshot } = await verifyClientBackupIntegrityAdmin(snap, userProfile);
      setBackups((prev) => prev.map((b) => (b.id === snap.id ? updatedSnapshot : b)));
      setLastVerification({ backupId: snap.id, result });
      setFeedback(
        result.valid
          ? `Integridade SHA-256 validada para ${snap.id} (${result.verifiedChunks}/${result.expectedChunks} blocos íntegros).`
          : `Falha de integridade em ${snap.id}: status ${result.status}.`,
      );
    } catch (err) {
      setErrorMsg(translateAppError(err).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleExportJson = async (snap: ClientBackupSnapshot) => {
    setBusyId(snap.id);
    setErrorMsg(null);
    try {
      const { filename, integrity } = await exportClientBackupBundleAdmin(snap);
      setLastVerification({ backupId: snap.id, result: integrity });
      setFeedback(
        `Arquivo ${filename} exportado (${integrity.valid ? 'SHA-256 válido' : 'atenção: integridade divergente'}).`,
      );
    } catch (err) {
      setErrorMsg(translateAppError(err).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePin = async (snap: ClientBackupSnapshot) => {
    setBusyId(snap.id);
    setErrorMsg(null);
    try {
      const updated = await togglePinClientBackupAdmin(snap, !snap.pinned, userProfile);
      setBackups((prev) => prev.map((b) => (b.id === snap.id ? updated : b)));
      setFeedback(
        updated.pinned
          ? `Snapshot ${snap.id} fixado e protegido contra remoção pela retenção.`
          : `Proteção removida do snapshot ${snap.id}.`,
      );
    } catch (err) {
      setErrorMsg(translateAppError(err).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setBusyId(target.id);
    setErrorMsg(null);
    try {
      await deleteClientBackupAdmin(target.id, userProfile);
      setBackups((prev) => prev.filter((b) => b.id !== target.id));
      setFeedback(`Snapshot ${target.id} excluído permanentemente do Firestore.`);
    } catch (err) {
      setErrorMsg(translateAppError(err).message);
    } finally {
      setBusyId(null);
    }
  };

  const activeCollections = getCollectionsForBackupPolicy(policy);
  const latestBackup = backups[0] || null;
  const verifiedCount = backups.filter((b) => b.status === 'verified').length;

  return (
    <div data-testid="backups-automation-panel" className="space-y-6">
      {/* Cabeçalho & Ação Principal */}
      <div className="bg-white dark:bg-[#0D1E31] border border-slate-200 dark:border-[#1E334D] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-[var(--color-primary)] dark:text-[#E5C77B]" />
            Backups Manuais de Dados Críticos (Firestore)
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
            Snapshots sob demanda com assinatura SHA-256 e exportação em JSON restritos a administradores. O backup automático foi desativado para preservar a cota diária gratuita do Firestore — os snapshots só rodam quando você acionar manualmente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading || runningBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#274060] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#152840] disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
          <button
            type="button"
            data-testid="run-backup-now-btn"
            onClick={() => void handleRunBackupNow()}
            disabled={runningBackup}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--color-primary)] hover:opacity-95 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            {runningBackup ? 'Gerando Snapshot SHA-256…' : 'Executar Backup Manual Agora'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 font-medium flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800 text-xs text-red-900 dark:text-red-200 font-medium flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPIs de Segurança e Integridade */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0D1E31] border border-slate-200 dark:border-[#1E334D] rounded-xl p-4 space-y-1">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Modo de Execução
          </p>
          <p className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Somente Manual</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Zero leituras ou gravações automáticas
          </p>
        </div>

        <div className="bg-white dark:bg-[#0D1E31] border border-slate-200 dark:border-[#1E334D] rounded-xl p-4 space-y-1">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Último Snapshot Seguro
          </p>
          <p className="text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {latestBackup ? `${latestBackup.totalRecords} reg.` : 'Nenhum ainda'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
            {latestBackup ? formatDateTimeBR(latestBackup.createdAt) : 'Execute o primeiro backup manual'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0D1E31] border border-slate-200 dark:border-[#1E334D] rounded-xl p-4 space-y-1">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Integridade Criptográfica
          </p>
          <p className="text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            SHA-256 · {verifiedCount}/{backups.length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {latestBackup
              ? `Hash: ${latestBackup.integrityHashSha256.slice(0, 14)}…`
              : 'Blocos imutáveis no Firestore'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0D1E31] border border-slate-200 dark:border-[#1E334D] rounded-xl p-4 space-y-1">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Política de Retenção
          </p>
          <p className="text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {backups.length} / {policy.retentionCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {activeCollections.length} coleções críticas selecionadas
          </p>
        </div>
      </div>

      {/* Configuração do Escopo e Retenção do Backup Manual */}
      <form
        onSubmit={handleSavePolicy}
        className="bg-white dark:bg-[#0D1E31] border border-slate-200 dark:border-[#1E334D] rounded-xl p-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1E334D] pb-3.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[var(--color-primary)] dark:text-[#E5C77B]" />
              Escopo e Retenção do Backup Manual
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Defina quantos snapshots manter e quais coleções entram quando você executar um backup manual.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="bkp-retention" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Retenção (máx. snapshots não fixados)
            </label>
            <input
              id="bkp-retention"
              type="number"
              min={1}
              max={90}
              value={policy.retentionCount}
              onChange={(e) =>
                setPolicy((prev) => ({ ...prev, retentionCount: Number(e.target.value) }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#274060] bg-white dark:bg-[#10243A] text-xs text-slate-900 dark:text-white font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="bkp-notes" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Nota para próximo backup manual (opcional)
            </label>
            <input
              id="bkp-notes"
              type="text"
              maxLength={200}
              value={backupNotes}
              onChange={(e) => setBackupNotes(e.target.value)}
              placeholder="Ex.: Pré-protocolo lote dezembro"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#274060] bg-white dark:bg-[#10243A] text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-[#1E334D]">
          <div className="space-y-1.5">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={policy.includeFinancials}
                onChange={(e) =>
                  setPolicy((prev) => ({ ...prev, includeFinancials: e.target.checked }))
                }
                className="w-4 h-4 rounded border-slate-300 dark:border-[#2C3F5E] text-[var(--color-primary)]"
              />
              Incluir registros financeiros dos casos (orçamentos, parcelas e histórico financeiro)
            </label>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Coleções incluídas:{' '}
              {activeCollections.map((c) => COLLECTION_LABELS[c] || c).join(' · ')}
            </p>
          </div>

          <button
            type="submit"
            disabled={savingPolicy}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[var(--color-primary)] text-[var(--color-primary)] dark:border-[#E5C77B] dark:text-[#E5C77B] hover:bg-slate-50 dark:hover:bg-[#152840] text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5" />
            {savingPolicy ? 'Salvando…' : 'Salvar Configurações'}
          </button>
        </div>
      </form>

      {/* Diagnóstico da última verificação SHA-256 */}
      {lastVerification && (
        <div
          className={`rounded-xl border p-4 text-xs space-y-1 ${
            lastVerification.result.valid
              ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50/70 dark:bg-red-950/25 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
          }`}
        >
          <p className="font-bold">
            Auditoria SHA-256 — {lastVerification.backupId}:{' '}
            {lastVerification.result.valid ? 'Integridade 100% confirmada' : `Divergência (${lastVerification.result.status})`}
          </p>
          <p className="font-mono text-[11px] break-all">
            Manifesto: {lastVerification.result.expectedManifestHash} · Blocos validados:{' '}
            {lastVerification.result.verifiedChunks}/{lastVerification.result.expectedChunks}
          </p>
        </div>
      )}

      {/* Histórico de Snapshots */}
      <div className="bg-white dark:bg-[#0D1E31] border border-slate-200 dark:border-[#1E334D] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E334D] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Histórico de Snapshots de Clientes ({backups.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Snapshots fixados nunca são removidos pela retenção.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Carregando histórico de backups criptografados…
          </div>
        ) : backups.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Nenhum snapshot registrado ainda
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Clique em “Executar Backup Manual Agora” quando desejar gerar um snapshot SHA-256 dos dados críticos.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E334D] bg-slate-50 dark:bg-[#091524] text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4 font-semibold">Snapshot &amp; Origem</th>
                  <th className="py-3 px-4 font-semibold">Registros Críticos</th>
                  <th className="py-3 px-4 font-semibold">Tamanho / Blocos</th>
                  <th className="py-3 px-4 font-semibold">Hash SHA-256 &amp; Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#192D45]">
                {backups.map((snap) => {
                  const isBusy = busyId === snap.id;
                  const clientsCount = snap.countsByCollection?.clients ?? 0;
                  const casesCount = snap.countsByCollection?.cases ?? 0;
                  const docsCount = snap.countsByCollection?.caseDocuments ?? 0;
                  return (
                    <tr
                      key={snap.id}
                      data-testid={`backup-row-${snap.id}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-[#112338]/60"
                    >
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-mono font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          {snap.pinned && (
                            <Pin className="w-3.5 h-3.5 text-amber-600 dark:text-[#E5C77B] shrink-0" />
                          )}
                          <span>{snap.id}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {formatDateTimeBR(snap.createdAt)} · {TRIGGER_LABELS[snap.triggerType]}
                        </p>
                        {snap.notes && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                            {snap.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        <div className="font-semibold">{snap.totalRecords} total</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {clientsCount} cli · {casesCount} casos · {docsCount} docs
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        <div>{formatBackupBytes(snap.totalBytes)}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {snap.chunkCount} bloco(s)
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-mono text-[11px] text-slate-700 dark:text-slate-200">
                          {snap.integrityHashSha256.slice(0, 16)}…
                        </div>
                        <div className="text-[11px] font-semibold mt-0.5 flex items-center gap-1">
                          {snap.status === 'verified' ? (
                            <span className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Integridade Verificada
                            </span>
                          ) : snap.status === 'failed' ? (
                            <span className="text-red-700 dark:text-red-400 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Falha de Integridade
                            </span>
                          ) : (
                            <span className="text-slate-600 dark:text-slate-300">
                              Concluído (aguardando verificação)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleVerifyIntegrity(snap)}
                            aria-label={`Verificar integridade de ${snap.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-[#274060] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#17304D] disabled:opacity-50"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Verificar
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleExportJson(snap)}
                            aria-label={`Baixar JSON de ${snap.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-[#274060] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#17304D] disabled:opacity-50"
                          >
                            <Download className="w-3.5 h-3.5" />
                            JSON
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleTogglePin(snap)}
                            aria-label={snap.pinned ? `Desafixar ${snap.id}` : `Fixar ${snap.id}`}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-300 dark:border-[#274060] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#17304D] disabled:opacity-50"
                          >
                            {snap.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || snap.pinned}
                            title={snap.pinned ? 'Desafixe o snapshot antes de excluir' : 'Excluir snapshot'}
                            aria-label={`Excluir ${snap.id}`}
                            onClick={() => setDeleteTarget(snap)}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-red-200 dark:border-red-900/60 text-[11px] font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmActionModal
        open={Boolean(deleteTarget)}
        title="Excluir snapshot de backup"
        description={`Tem certeza que deseja excluir permanentemente o snapshot ${deleteTarget?.id || ''} e todos os seus blocos do Firestore?`}
        confirmLabel="Excluir Snapshot"
        tone="danger"
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
};
