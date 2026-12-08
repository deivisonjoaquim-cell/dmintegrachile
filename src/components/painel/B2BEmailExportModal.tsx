import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Mail,
  X,
} from 'lucide-react';
import type { B2BProspect } from '../../types/domain';
import {
  buildB2BEmailContactsCsv,
  buildB2BEmailListDelimited,
  buildB2BEmailListTxt,
  buildB2BHistoryCsv,
  filterProspectsForEmailExport,
  isCorporateEmailDomain,
  type B2BEmailExportScope,
} from '../../utils/b2bProspection';

interface B2BEmailExportModalProps {
  open: boolean;
  onClose: () => void;
  prospects: B2BProspect[];
  selectedIds: string[];
  followUpAfterDays: number;
  initialScope?: B2BEmailExportScope;
  onExported?: (message: string) => void;
}

function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export const B2BEmailExportModal: React.FC<B2BEmailExportModalProps> = ({
  open,
  onClose,
  prospects,
  selectedIds,
  followUpAfterDays,
  initialScope,
  onExported,
}) => {
  const [scope, setScope] = useState<B2BEmailExportScope>(
    initialScope || (selectedIds.length > 0 ? 'selecionados' : 'todos'),
  );
  const [regiao, setRegiao] = useState('Todas');
  const [nicho, setNicho] = useState('Todos');
  const [corporateOnly, setCorporateOnly] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialScope) {
      setScope(initialScope);
    } else if (selectedIds.length > 0) {
      setScope('selecionados');
    }
  }, [open, initialScope, selectedIds.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const availableRegions = useMemo(() => {
    const set = new Set<string>();
    for (const p of prospects) {
      if (p.regiao?.trim()) set.add(p.regiao.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [prospects]);

  const availableNiches = useMemo(() => {
    const set = new Set<string>();
    for (const p of prospects) {
      if (p.nicho?.trim()) set.add(p.nicho.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [prospects]);

  const filtered = useMemo(
    () =>
      filterProspectsForEmailExport(prospects, {
        scope,
        regiao,
        nicho,
        corporateOnly,
        selectedIds,
        followUpAfterDays,
      }),
    [prospects, scope, regiao, nicho, corporateOnly, selectedIds, followUpAfterDays],
  );

  const summary = useMemo(() => {
    let corporate = 0;
    const regions = new Set<string>();
    for (const item of filtered) {
      if (isCorporateEmailDomain(item.email)) corporate += 1;
      if (item.regiao) regions.add(item.regiao);
    }
    return {
      total: filtered.length,
      corporate,
      regions: regions.size,
    };
  }, [filtered]);

  if (!open) return null;

  const dateStamp = new Date().toISOString().slice(0, 10);

  const handleCopy = async (content: string, key: string, label: string) => {
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedKey(key);
      onExported?.(`${filtered.length} e-mail(s) copiado(s) (${label}).`);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 2200);
    } catch {
      onExported?.('Não foi possível copiar para a área de transferência.');
    }
  };

  const handleDownloadTxt = () => {
    if (filtered.length === 0) return;
    triggerFileDownload(
      buildB2BEmailListTxt(filtered),
      `emails-b2b-chile-${dateStamp}.txt`,
      'text/plain;charset=utf-8;',
    );
    onExported?.(`Exportada lista limpa com ${filtered.length} e-mail(s) (.TXT).`);
  };

  const handleDownloadContactsCsv = () => {
    if (filtered.length === 0) return;
    triggerFileDownload(
      buildB2BEmailContactsCsv(filtered),
      `contatos-emails-b2b-${dateStamp}.csv`,
      'text/csv;charset=utf-8;',
    );
    onExported?.(`Exportados ${filtered.length} contato(s) em CSV para campanhas de e-mail.`);
  };

  const handleDownloadFullCsv = () => {
    if (filtered.length === 0) return;
    triggerFileDownload(
      buildB2BHistoryCsv(filtered),
      `auditoria-prospeccao-b2b-${dateStamp}.csv`,
      'text/csv;charset=utf-8;',
    );
    onExported?.(`Exportado relatório completo com ${filtered.length} empresa(s) em CSV.`);
  };

  const scopeOptions: Array<{ id: B2BEmailExportScope; label: string; disabled?: boolean }> = [
    { id: 'todos', label: 'Toda a base' },
    { id: 'fila', label: 'Fila pendente / rascunho' },
    { id: 'enviados', label: 'Já enviados' },
    { id: 'followup_vencido', label: `Follow-up vencido (${followUpAfterDays}d+)` },
    { id: 'responderam', label: 'Responderam' },
    { id: 'nao_convertidos', label: 'Não convertidos' },
    {
      id: 'selecionados',
      label: `Selecionados (${selectedIds.length})`,
      disabled: selectedIds.length === 0,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050B16]/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Exportar listagem de e-mails B2B"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid="b2b-email-export-modal"
        className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2E47] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Exportar Listagem de E-mails B2B
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Listagem deduplicada e higienizada pronta para Gmail (CCO), Brevo, Mailchimp, RD Station ou Excel.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de exportação"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#162238]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Segment selector */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Segmento de contatos
            </p>
            <div className="flex flex-wrap gap-1.5">
              {scopeOptions.map((opt) => {
                const active = scope === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => setScope(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-40 ${
                      active
                        ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                        : 'border border-slate-200 dark:border-[#243652] bg-slate-50 dark:bg-[#111C30] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172640]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Região
              </label>
              <select
                value={regiao}
                onChange={(e) => setRegiao(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="Todas">Todas as regiões</option>
                {availableRegions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Nicho / Rubro
              </label>
              <select
                value={nicho}
                onChange={(e) => setNicho(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="Todos">Todos os nichos</option>
                {availableNiches.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-[#243652] bg-slate-50 dark:bg-[#111C30] text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={corporateOnly}
                onChange={(e) => setCorporateOnly(e.target.checked)}
                className="rounded border-slate-300 text-[#0B1F33] focus:ring-[#C9A86A]"
              />
              <span>Apenas domínios corporativos</span>
            </label>
          </div>

          {/* Live Summary Metrics */}
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 px-3.5 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-slate-50/70 dark:bg-[#09111F] text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 dark:text-slate-300 tabular-nums">
              <span>
                <strong className="text-slate-900 dark:text-white">{summary.total}</strong> e-mails únicos prontos
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-slate-900 dark:text-white">{summary.corporate}</strong> domínios próprios
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-slate-900 dark:text-white">{summary.regions}</strong> região(ões)
              </span>
            </div>
          </div>

          {/* Live Email Preview */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Prévia da listagem ({filtered.length})
            </p>
            {filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#243652] p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Nenhum e-mail comercial corresponde aos filtros selecionados.
              </div>
            ) : (
              <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 dark:border-[#1E2E47] divide-y divide-slate-100 dark:divide-[#18263D] bg-white dark:bg-[#08101D]">
                {filtered.map((item) => (
                  <div
                    key={item.id}
                    className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="font-mono text-slate-900 dark:text-slate-100 truncate">
                        {item.email}
                      </span>
                      <span className="text-[11px] text-slate-400 hidden sm:inline truncate">
                        — {item.empresa}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                      {item.status} · {isCorporateEmailDomain(item.email) ? 'Corporativo' : 'Webmail'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Export Actions Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleDownloadTxt}
              data-testid="b2b-export-txt-btn"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1F33] text-white hover:bg-[#132E4A] dark:bg-[#C9A86A] dark:text-[#070E1C] dark:hover:bg-[#D9BA7D] text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-40"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              Baixar E-mails (.TXT)
            </button>

            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleDownloadContactsCsv}
              data-testid="b2b-export-contacts-csv-btn"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-[#172640] text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-40"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
              Planilha E-mails (.CSV)
            </button>

            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() =>
                void handleCopy(
                  buildB2BEmailListDelimited(filtered, ', '),
                  'bcc',
                  'separados por vírgula para CCO',
                )
              }
              data-testid="b2b-copy-emails-bcc-btn"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-[#172640] text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-40"
            >
              {copiedKey === 'bcc' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Mail className="w-3.5 h-3.5 shrink-0" />
              )}
              {copiedKey === 'bcc' ? 'Copiado (CCO)' : 'Copiar p/ Gmail (CCO)'}
            </button>

            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() =>
                void handleCopy(
                  buildB2BEmailListTxt(filtered),
                  'lines',
                  '1 e-mail por linha',
                )
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-[#243652] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#172640] text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-40"
            >
              {copiedKey === 'lines' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              {copiedKey === 'lines' ? 'Lista copiada' : 'Copiar 1 por linha'}
            </button>

            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() =>
                void handleCopy(
                  buildB2BEmailListDelimited(filtered, '; '),
                  'outlook',
                  'separados por ponto e vírgula',
                )
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-[#243652] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#172640] text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-40"
            >
              {copiedKey === 'outlook' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              {copiedKey === 'outlook' ? 'Copiado (;)' : 'Copiar p/ Outlook (;)'}
            </button>

            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleDownloadFullCsv}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-[#243652] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#172640] text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              Auditoria Completa (.CSV)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
