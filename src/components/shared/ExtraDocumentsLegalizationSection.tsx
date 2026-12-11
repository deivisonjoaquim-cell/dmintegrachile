import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
} from 'lucide-react';
import type {
  Case,
  CaseDocument,
  Client,
  ClientExtraDocumentPlanItem,
  ClientExtraDocumentStatus,
  Dependent,
  ExtraDocumentCategory,
  UserRole,
} from '../../types/domain';
import {
  makeId,
  saveDocumentAudited,
  updateClientPortalDocAudited,
} from '../../services/firestoreService';
import { translateAppError } from '../../services/errorService';
import {
  DOCUMENT_CATALOG_BY_ID,
  DOCUMENT_LEGALIZATION_CATALOG,
  EXTRA_DOC_STATUS_LABELS,
  EXTRA_DOCUMENT_CATEGORY_LABELS,
  buildMissingExtraCaseDocuments,
  evaluateDocumentLegalizationPlan,
  type EvaluatedDocumentLegalizationItem,
} from '../../utils/documentLegalizationCatalog';

export interface ExtraDocumentsLegalizationSectionProps {
  mode: 'client' | 'staff';
  client: Client;
  role?: UserRole;
  dependents?: Dependent[];
  activeCase?: Pick<Case, 'id' | 'clientId' | 'visaCategoryId' | 'titulo'> | null;
  caseDocuments?: CaseDocument[];
  isMercosulRoute?: boolean;
  canEdit?: boolean;
  compact?: boolean;
  onRefresh: () => Promise<void>;
  onFeedback?: (message: string) => void;
}

const ORDERED_CATEGORIES: ExtraDocumentCategory[] = [
  'academicos',
  'profissionais',
  'civis_familiares',
  'financeiros_previdenciarios',
  'saude_transito_residencia',
];

const STATUS_OPTIONS: ClientExtraDocumentStatus[] = [
  'planejado',
  'em_emissao',
  'apostilado',
  'traduzido',
  'pronto',
];

function apostilleToneClass(level: EvaluatedDocumentLegalizationItem['exigeApostila']): string {
  if (level === 'obrigatoria') return 'text-[#9A3412] dark:text-amber-300 font-semibold';
  if (level === 'recomendada') return 'text-[#0F3D91] dark:text-sky-300 font-medium';
  return 'text-slate-500 dark:text-slate-400';
}

function translationToneClass(level: EvaluatedDocumentLegalizationItem['exigeTraducao']): string {
  if (level === 'obrigatoria_oficial') return 'text-[#9A3412] dark:text-amber-300 font-semibold';
  if (level === 'dispensada_mercosul') return 'text-emerald-700 dark:text-emerald-400 font-semibold';
  if (level === 'recomendada_chile') return 'text-[#0F3D91] dark:text-sky-300 font-medium';
  return 'text-slate-500 dark:text-slate-400';
}

export const ExtraDocumentsLegalizationSection: React.FC<ExtraDocumentsLegalizationSectionProps> = ({
  mode,
  client,
  role = 'consultor',
  dependents = [],
  activeCase = null,
  caseDocuments = [],
  isMercosulRoute = true,
  canEdit = true,
  compact = false,
  onRefresh,
  onFeedback,
}) => {
  const [selectedPerson, setSelectedPerson] = useState<string>('Titular');
  const [catalogOpen, setCatalogOpen] = useState<boolean>(false);
  const [customFormOpen, setCustomFormOpen] = useState<boolean>(false);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<ExtraDocumentCategory>('academicos');
  const [customNotes, setCustomNotes] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [syncingChecklist, setSyncingChecklist] = useState(false);
  const [localFeedback, setLocalFeedback] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const rawItems = useMemo<ClientExtraDocumentPlanItem[]>(
    () => (Array.isArray(client.documentosExtrasPlanejados) ? client.documentosExtrasPlanejados : []),
    [client.documentosExtrasPlanejados],
  );

  const plan = useMemo(
    () =>
      evaluateDocumentLegalizationPlan({
        clientPlanItems: rawItems,
        isMercosulRoute,
      }),
    [rawItems, isMercosulRoute],
  );

  const personOptions = useMemo(() => {
    const list = ['Titular'];
    for (const dep of dependents) {
      if (dep.nomeCompleto?.trim() && !list.includes(dep.nomeCompleto.trim())) {
        list.push(dep.nomeCompleto.trim());
      }
    }
    return list;
  }, [dependents]);

  const missingCaseDocs = useMemo(() => {
    if (mode !== 'staff' || !activeCase || plan.itens.length === 0) return [];
    return buildMissingExtraCaseDocuments({
      caseId: activeCase.id,
      clientId: client.id,
      evaluatedItems: plan.itens,
      existingCaseDocs: caseDocuments,
      makeDocId: () => makeId('doc'),
    });
  }, [mode, activeCase, client.id, plan.itens, caseDocuments]);

  const catalogByCategory = useMemo(() => {
    return ORDERED_CATEGORIES.map((cat) => ({
      categoria: cat,
      label: EXTRA_DOCUMENT_CATEGORY_LABELS[cat],
      docs: DOCUMENT_LEGALIZATION_CATALOG.filter((d) => d.categoria === cat),
    }));
  }, []);

  const persistPlanItems = async (nextItems: ClientExtraDocumentPlanItem[], successMessage: string) => {
    setBusy(true);
    setLocalError(null);
    setLocalFeedback(null);
    try {
      const clamped = nextItems.slice(0, 40);
      const now = new Date().toISOString();
      if (mode === 'client') {
        await updateClientPortalDocAudited(
          'clients',
          client.id,
          {
            documentosExtrasPlanejados: clamped,
            updatedAt: now,
          },
          'documentos_extras',
          rawItems,
        );
      } else {
        const updatedClient: Client = {
          ...client,
          documentosExtrasPlanejados: clamped,
          updatedAt: now,
        };
        await saveDocumentAudited(
          'clients',
          client.id,
          updatedClient as unknown as Record<string, unknown>,
          false,
          role,
          'documentos_extras',
          client,
        );
      }
      setLocalFeedback(successMessage);
      onFeedback?.(successMessage);
      await onRefresh();
    } catch (err) {
      setLocalError(translateAppError(err, { source: 'extra_docs_save' }).message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddCatalogDoc = async (catalogId: string) => {
    const def = DOCUMENT_CATALOG_BY_ID[catalogId];
    if (!def || !canEdit) return;
    const exists = rawItems.some(
      (i) => i.catalogId === catalogId && (i.pessoa || 'Titular').toLowerCase() === selectedPerson.toLowerCase(),
    );
    if (exists) {
      setLocalFeedback(`"${def.nomeCurto}" já está no planejamento de ${selectedPerson}.`);
      return;
    }
    const now = new Date().toISOString();
    const newItem: ClientExtraDocumentPlanItem = {
      id: makeId('extdoc'),
      catalogId: def.id,
      nomeDocumento: def.nome,
      categoria: def.categoria,
      pessoa: selectedPerson,
      finalidade: def.finalidade,
      statusPreparo: 'planejado',
      updatedAt: now,
    };
    await persistPlanItems([...rawItems, newItem], `"${def.nomeCurto}" adicionado ao planejamento de ${selectedPerson}.`);
  };

  const handleAddCustomDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const cleanName = customName.trim();
    if (cleanName.length < 2) {
      setLocalError('Informe o nome do documento (ex.: Certificado de especialização, Certidão de óbito, Diploma).');
      return;
    }
    const now = new Date().toISOString();
    const newItem: ClientExtraDocumentPlanItem = {
      id: makeId('extdoc'),
      nomeDocumento: cleanName.slice(0, 220),
      categoria: customCategory,
      pessoa: selectedPerson,
      finalidade: 'ambos',
      statusPreparo: 'planejado',
      observacoes: customNotes.trim() ? customNotes.trim().slice(0, 400) : undefined,
      updatedAt: now,
    };
    await persistPlanItems([...rawItems, newItem], `"${cleanName}" adicionado para conferência de Apostila e Tradução.`);
    setCustomName('');
    setCustomNotes('');
    setCustomFormOpen(false);
  };

  const handleStatusChange = async (itemId: string, statusPreparo: ClientExtraDocumentStatus) => {
    if (!canEdit) return;
    const now = new Date().toISOString();
    const next = rawItems.map((i) => (i.id === itemId ? { ...i, statusPreparo, updatedAt: now } : i));
    await persistPlanItems(next, `Status atualizado para "${EXTRA_DOC_STATUS_LABELS[statusPreparo]}".`);
  };

  const handleRemoveItem = async (itemId: string, label: string) => {
    if (!canEdit) return;
    const next = rawItems.filter((i) => i.id !== itemId);
    await persistPlanItems(next, `"${label}" removido do planejamento.`);
  };

  const handleSyncToCaseChecklist = async () => {
    if (mode !== 'staff' || !canEdit || !activeCase || missingCaseDocs.length === 0) return;
    setSyncingChecklist(true);
    setLocalError(null);
    setLocalFeedback(null);
    try {
      for (const doc of missingCaseDocs) {
        await saveDocumentAudited(
          'caseDocuments',
          doc.id,
          doc as unknown as Record<string, unknown>,
          true,
          role,
          'extra_doc_checklist',
        );
      }
      const msg = `${missingCaseDocs.length} documento(s) complementar(es) enviado(s) ao Checklist do Processo "${activeCase.titulo}".`;
      setLocalFeedback(msg);
      onFeedback?.(msg);
      await onRefresh();
    } catch (err) {
      setLocalError(translateAppError(err, { source: 'extra_docs_checklist_sync' }).message);
    } finally {
      setSyncingChecklist(false);
    }
  };

  const toggleDetails = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div
      data-testid="extra-documents-legalization-section"
      className={`rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] ${
        compact ? 'p-3.5 space-y-3.5' : 'p-5 space-y-4'
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C76B] shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-[#0B1F33] dark:text-white">
              Diplomas, Certificados &amp; Outros Documentos (Apostila &amp; Tradução)
            </h3>
          </div>
          <p className="text-xs text-[#475569] dark:text-slate-400 mt-1">
            Planeje documentos acadêmicos, profissionais, civis, financeiros e de trânsito para saber exatamente o que exige Apostila de Haia (CNJ) e Tradução Oficial no Chile.
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="extra-docs-toggle-catalog"
              onClick={() => setCatalogOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] text-xs font-semibold hover:opacity-95 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {catalogOpen ? 'Fechar catálogo' : 'Adicionar do catálogo'}
            </button>
            <button
              type="button"
              data-testid="extra-docs-toggle-custom"
              onClick={() => setCustomFormOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C] whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Outro documento
            </button>
          </div>
        )}
      </div>

      {/* Base Legal Summary */}
      <div className="rounded-lg border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#111C30] p-3 text-xs text-[#334155] dark:text-slate-300 space-y-1.5">
        <p className="font-semibold text-[#0B1F33] dark:text-slate-100">
          Regra legal aplicada ({isMercosulRoute ? 'Rota Mercosul — Decreto Nº 5.852/2006' : 'Rota fora do Mercosul'})
        </p>
        <p className="leading-relaxed">{plan.resumoLegalTraducao}</p>
      </div>

      {/* Summary metrics strip (zero pills) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-lg border border-[#E5DFD2] dark:border-[#1E2E47] px-3 py-2 bg-[#FAF9F6]/60 dark:bg-[#111C30]/60">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Planejados</p>
          <p className="text-base font-bold text-[#0B1F33] dark:text-white tabular-nums mt-0.5">{plan.totalDocumentos}</p>
        </div>
        <div className="rounded-lg border border-[#E5DFD2] dark:border-[#1E2E47] px-3 py-2 bg-[#FAF9F6]/60 dark:bg-[#111C30]/60">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Apostila obrigatória</p>
          <p className="text-base font-bold text-[#9A3412] dark:text-amber-300 tabular-nums mt-0.5">{plan.totalApostilaObrigatoria}</p>
        </div>
        <div className="rounded-lg border border-[#E5DFD2] dark:border-[#1E2E47] px-3 py-2 bg-[#FAF9F6]/60 dark:bg-[#111C30]/60">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Tradução oficial</p>
          <p className="text-base font-bold text-[#0F3D91] dark:text-sky-300 tabular-nums mt-0.5">{plan.totalTraducaoObrigatoria}</p>
        </div>
        <div className="rounded-lg border border-[#E5DFD2] dark:border-[#1E2E47] px-3 py-2 bg-[#FAF9F6]/60 dark:bg-[#111C30]/60">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Dispensados (Mercosul)</p>
          <p className="text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">{plan.totalDispensadosTraducaoMercosul}</p>
        </div>
      </div>

      {/* Staff sync to case checklist */}
      {mode === 'staff' && canEdit && activeCase && missingCaseDocs.length > 0 && (
        <div className="rounded-lg border border-[#CBD5E1] dark:border-[#243B56] bg-[#F8FAFC] dark:bg-[#11263D] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <span className="text-[#0B1F33] dark:text-slate-200">
            <strong>{missingCaseDocs.length}</strong> item(ns) deste planejamento ainda não estão no checklist do processo{' '}
            <strong>{activeCase.titulo}</strong>.
          </span>
          <button
            type="button"
            disabled={syncingChecklist}
            data-testid="extra-docs-sync-checklist"
            onClick={() => void handleSyncToCaseChecklist()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F3D91] hover:bg-[#0B2D6D] text-white text-xs font-semibold disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingChecklist ? 'animate-spin' : ''}`} />
            {syncingChecklist ? 'Enviando...' : `Enviar ${missingCaseDocs.length} para Checklist do Processo`}
          </button>
        </div>
      )}

      {localFeedback && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/35 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{localFeedback}</span>
        </div>
      )}

      {localError && (
        <div className="rounded-lg border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/35 px-3 py-2 text-xs text-[#C82333] dark:text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{localError}</span>
        </div>
      )}

      {/* Quick-add Catalog Picker */}
      {canEdit && catalogOpen && (
        <div className="rounded-xl border border-[#D5CEC0] dark:border-[#243B56] bg-[#FAF9F6] dark:bg-[#0B192B] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#0B1F33] dark:text-white">
              Selecione documentos do catálogo Brasil–Chile
            </p>
            <div className="flex items-center gap-2 text-xs">
              <label htmlFor={`extra-doc-person-${client.id}`} className="text-slate-600 dark:text-slate-400">
                Vincular a:
              </label>
              <select
                id={`extra-doc-person-${client.id}`}
                value={selectedPerson}
                onChange={(e) => setSelectedPerson(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0D1422] text-xs text-[#0B1F33] dark:text-slate-100"
              >
                {personOptions.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {catalogByCategory.map((group) => (
              <div key={group.categoria} className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#8C6D14] dark:text-[#E5C76B]">
                  {group.label}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {group.docs.map((doc) => {
                    const alreadyAdded = rawItems.some(
                      (i) => i.catalogId === doc.id && (i.pessoa || 'Titular').toLowerCase() === selectedPerson.toLowerCase(),
                    );
                    const tradLevel = isMercosulRoute ? doc.exigeTraducaoMercosul : doc.exigeTraducaoOutrasRotas;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        disabled={busy || alreadyAdded}
                        data-testid={`extra-catalog-add-${doc.id}`}
                        onClick={() => void handleAddCatalogDoc(doc.id)}
                        className={`text-left p-2.5 rounded-lg border transition-colors ${
                          alreadyAdded
                            ? 'border-emerald-300 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/25 opacity-80 cursor-default'
                            : 'border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] hover:border-[#0F3D91] dark:hover:border-[#60A5FA]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-[#0B1F33] dark:text-slate-100 leading-snug">
                            {doc.nomeCurto}
                          </span>
                          <span className="text-[11px] font-semibold shrink-0 text-[#0F3D91] dark:text-sky-300">
                            {alreadyAdded ? 'Adicionado' : '+ Incluir'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          {doc.exigeApostila === 'obrigatoria'
                            ? 'Apostila obrigatória'
                            : doc.exigeApostila === 'recomendada'
                              ? 'Apostila recomendada'
                              : 'Sem apostila'}{' '}
                          ·{' '}
                          {tradLevel === 'obrigatoria_oficial'
                            ? 'Tradução oficial'
                            : tradLevel === 'dispensada_mercosul'
                              ? 'Dispensa tradução (Mercosul)'
                              : tradLevel === 'recomendada_chile'
                                ? 'Tradução recomendada'
                                : 'Sem tradução'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Custom Document Form */}
      {canEdit && customFormOpen && (
        <form
          onSubmit={(e) => void handleAddCustomDoc(e)}
          className="rounded-xl border border-[#D5CEC0] dark:border-[#243B56] bg-[#FAF9F6] dark:bg-[#0B192B] p-3.5 space-y-3 text-xs"
        >
          <p className="font-bold text-[#0B1F33] dark:text-white">
            Adicionar documento personalizado (avaliação automática de Apostila &amp; Tradução)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Ex.: Certificado de especialização médica, Sentença..."
              data-testid="extra-custom-doc-name"
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0D1422] text-xs text-[#0B1F33] dark:text-slate-100"
            />
            <select
              value={selectedPerson}
              onChange={(e) => setSelectedPerson(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0D1422] text-xs text-[#0B1F33] dark:text-slate-100"
            >
              {personOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value as ExtraDocumentCategory)}
              className="px-2.5 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0D1422] text-xs text-[#0B1F33] dark:text-slate-100"
            >
              {ORDERED_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {EXTRA_DOCUMENT_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder="Observação opcional (órgão no Chile, prazo...)"
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0D1422] text-xs text-[#0B1F33] dark:text-slate-100"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setCustomFormOpen(false)}
              className="px-3 py-1.5 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busy}
              data-testid="extra-custom-doc-submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] text-xs font-semibold disabled:opacity-60"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              {busy ? 'Salvando...' : 'Salvar no planejamento'}
            </button>
          </div>
        </form>
      )}

      {/* Practical alerts if any */}
      {plan.alertasPraticos.length > 0 && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/25 p-3 space-y-1.5 text-xs text-amber-950 dark:text-amber-200">
          {plan.alertasPraticos.map((alerta, idx) => (
            <p key={idx} className="leading-relaxed">
              · {alerta}
            </p>
          ))}
        </div>
      )}

      {/* Planned Documents List */}
      {plan.itens.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D5CEC0] dark:border-[#243B56] py-6 px-4 text-center space-y-1.5">
          <p className="text-xs font-semibold text-[#0B1F33] dark:text-slate-200">
            Nenhum documento complementar adicionado ainda.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Use &ldquo;Adicionar do catálogo&rdquo; para incluir diplomas, históricos escolares, CNH, IRPF, procurações ou certidões e ver instantaneamente as regras de Apostila de Haia e Tradução.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E5DFD2] dark:divide-[#1E2E47] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-xl overflow-hidden">
          {plan.itens.map((item) => {
            const expanded = Boolean(expandedIds[item.id]);
            const currentStatus: ClientExtraDocumentStatus = item.statusPreparo || 'planejado';
            return (
              <div
                key={item.id}
                data-testid={`extra-doc-row-${item.catalogId || item.id}`}
                className="p-3.5 bg-white dark:bg-[#0D1422] space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-semibold text-[#0B1F33] dark:text-slate-100 leading-snug">
                      [{item.pessoa}] {item.nome}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {item.categoriaLabel} · {item.finalidadeLabel} · {item.ordemEmissaoLabel}
                    </p>
                    <p className="text-[11px] leading-relaxed">
                      <span className={apostilleToneClass(item.exigeApostila)}>{item.apostilaLabel}</span>
                      <span className="text-slate-400 mx-1.5">·</span>
                      <span className={translationToneClass(item.exigeTraducao)}>{item.traducaoLabel}</span>
                      <span className="text-slate-400 mx-1.5">·</span>
                      <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                        Validade: {item.validadeResumo}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {canEdit ? (
                      <select
                        aria-label={`Status de preparo de ${item.nome}`}
                        value={currentStatus}
                        disabled={busy}
                        onChange={(e) => void handleStatusChange(item.id, e.target.value as ClientExtraDocumentStatus)}
                        className="px-2 py-1 rounded-md border border-[#D5CEC0] dark:border-[#243B56] bg-[#FAF9F6] dark:bg-[#111C30] text-[11px] font-semibold text-[#0B1F33] dark:text-slate-100"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {EXTRA_DOC_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {EXTRA_DOC_STATUS_LABELS[currentStatus]}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleDetails(item.id)}
                      className="p-1.5 rounded-md border border-[#E5DFD2] dark:border-[#243B56] text-slate-600 dark:text-slate-300 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C]"
                      title={expanded ? 'Ocultar detalhes legais' : 'Ver onde apostilar, traduzir e base legal'}
                      aria-label={expanded ? 'Ocultar detalhes legais' : 'Ver detalhes legais'}
                    >
                      {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    {canEdit && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRemoveItem(item.id, item.nome)}
                        className="p-1.5 rounded-md border border-[#E5DFD2] dark:border-[#243B56] text-slate-500 hover:text-[#C82333] hover:border-red-300 dark:hover:border-red-800"
                        title="Remover documento do planejamento"
                        aria-label={`Remover ${item.nome}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {expanded && (
                  <div className="pt-2 border-t border-[#F1EDE4] dark:border-[#1E2E47] grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] text-[#334155] dark:text-slate-300">
                    <div>
                      <p className="font-semibold text-[#0B1F33] dark:text-slate-100">Órgão emissor &amp; Apostila</p>
                      <p className="mt-0.5 leading-relaxed">
                        <strong>Emissor:</strong> {item.orgaoEmissor}
                      </p>
                      <p className="mt-0.5 leading-relaxed">
                        <strong>Apostila:</strong> {item.ondeApostilar}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-[#0B1F33] dark:text-slate-100">Tradução &amp; Base Legal</p>
                      <p className="mt-0.5 leading-relaxed">
                        <strong>Tradução:</strong> {item.ondeTraduzir}
                      </p>
                      <p className="mt-0.5 leading-relaxed text-[#475569] dark:text-slate-400">
                        <strong>Base legal:</strong> {item.fundamentoLegal}
                      </p>
                    </div>
                    <div className="sm:col-span-2 text-[#475569] dark:text-slate-300 leading-relaxed">
                      <strong>Orientação prática:</strong> {item.observacaoPratica}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
