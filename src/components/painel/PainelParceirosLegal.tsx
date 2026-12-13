import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  History,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import { LegalBaseModal } from '../LegalBaseModal';
import { ConfirmActionModal } from '../ui/DesignSystem';
import { PartnerNetworkWorkspace } from './parceiros/PartnerNetworkWorkspace';
import { VisaCategoryEditorModal, VisaRequirementEditorModal } from './VisaCatalogModals';
import {
  checkSermigOfficialLinksLive,
  type SermigBatchCheckResponse,
  type SermigSourceCheckResult,
} from '../../services/sermigLegalClient';
import {
  callAiEndpoint,
  deleteDocumentAudited,
  makeId,
  saveDocumentAudited,
  syncOfficialLegalCatalog,
  uploadFileToServer,
} from '../../services/firestoreService';
import type {
  Case,
  DiagnosticRuleVersion,
  DocumentTemplate,
  EmpresaConfig,
  LegalSource,
  LegalSourceType,
  Partner,
  PartnerProposal,
  Task,
  UserProfile,
  UserRole,
  VisaCategory,
  VisaRequirement,
} from '../../types/domain';
import { formatDateBR, toIsoDate } from '../../utils/formatters';
import { getJurisdictionLabel, getJurisdictionTextClass } from '../../utils/legalJurisdiction';
import { isLegalSourceOutdated } from '../../utils/legalSync';
import {
  clearAiDraftCache,
  compactSourceForAi,
  loadAiDraftCache,
  prepareAiAttachment,
  sanitizeClientAiError,
  saveAiDraftCache,
  type AiResponseMeta,
} from '../../utils/aiClient';

interface PainelParceirosLegalProps {
  role: UserRole;
  userProfile: UserProfile;
  empresa: EmpresaConfig;
  partners: Partner[];
  partnerProposals: PartnerProposal[];
  proposalsLiveSynced?: boolean;
  proposalsLastSyncedAt?: Date | null;
  legalSources: LegalSource[];
  visaCategories: VisaCategory[];
  visaRequirements: VisaRequirement[];
  cases?: Case[];
  activeDiagnosticRules?: DiagnosticRuleVersion;
  documentTemplates?: DocumentTemplate[];
  requestedQuickCreatePartnerSeq?: number;
  onRefresh: () => Promise<void>;
  onRefreshPublic: () => Promise<void>;
  onOpenCase?: (caseId: string) => void;
  onOpenProspectionB2B?: () => void;
  sectionGroup?: 'parceiros' | 'legal' | 'todos';
}

type LegalTabKey = 'parceiros' | 'legal' | 'vistos';

interface LegalFilterPreset {
  id: string;
  nome: string;
  pais: string;
  tipo: string;
  status: string;
  onlyFav: boolean;
  q: string;
}

const PRESETS_STORAGE_KEY = 'dm_legal_filter_presets_v1';

export const PainelParceirosLegal: React.FC<PainelParceirosLegalProps> = (props) => {
  if (props.sectionGroup === 'parceiros') {
    return (
      <PartnerNetworkWorkspace
        role={props.role}
        userProfile={props.userProfile}
        empresa={props.empresa}
        partners={props.partners}
        partnerProposals={props.partnerProposals}
        proposalsLiveSynced={props.proposalsLiveSynced}
        proposalsLastSyncedAt={props.proposalsLastSyncedAt}
        legalSources={props.legalSources}
        requestedQuickCreatePartnerSeq={props.requestedQuickCreatePartnerSeq}
        onRefresh={props.onRefresh}
        onRefreshPublic={props.onRefreshPublic}
        onOpenProspectionB2B={props.onOpenProspectionB2B}
      />
    );
  }
  return <LegalCatalogWorkspace {...props} />;
};

const LegalCatalogWorkspace: React.FC<PainelParceirosLegalProps> = ({
  role,
  userProfile,
  empresa,
  partners,
  partnerProposals,
  legalSources,
  visaCategories,
  visaRequirements,
  cases = [],
  activeDiagnosticRules,
  documentTemplates = [],
  requestedQuickCreatePartnerSeq = 0,
  onRefresh,
  onRefreshPublic,
  onOpenCase,
  onOpenProspectionB2B,
  sectionGroup = 'todos',
}) => {
  const [tab, setTab] = useState<LegalTabKey>(sectionGroup === 'legal' ? 'legal' : 'parceiros');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (sectionGroup === 'legal') {
      setTab((prev) => (prev === 'parceiros' ? 'legal' : prev));
    }
  }, [sectionGroup]);

  useEffect(() => {
    if (requestedQuickCreatePartnerSeq && sectionGroup === 'todos') {
      setTab('parceiros');
    }
  }, [requestedQuickCreatePartnerSeq, sectionGroup]);

  // Busca & Filtros Base Legal
  const [searchLegal, setSearchLegal] = useState('');
  const [filterPais, setFilterPais] = useState<string>('Todos');
  const [filterTipo, setFilterTipo] = useState<string>('Todos');
  const [filterStatus, setFilterStatus] = useState<string>('Todos');
  const [onlyFav, setOnlyFav] = useState(false);
  const [onlyOutdated, setOnlyOutdated] = useState(false);
  const [syncingOfficial, setSyncingOfficial] = useState(false);
  const [checkingLiveLinks, setCheckingLiveLinks] = useState(false);
  const [batchVerifying, setBatchVerifying] = useState(false);
  const [liveCheckMap, setLiveCheckMap] = useState<Record<string, SermigSourceCheckResult>>({});
  const [liveCheckSummary, setLiveCheckSummary] = useState<SermigBatchCheckResponse['summary'] | null>(null);
  const [liveCheckedAt, setLiveCheckedAt] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'verificacao_asc' | 'verificacao_desc' | 'titulo'>('verificacao_asc');

  // Filtros dinâmicos da aba Vistos & Requisitos SERMIG
  const [visaSearch, setVisaSearch] = useState('');
  const [visaInsideFilter, setVisaInsideFilter] = useState<'Todos' | 'Sim' | 'Condicional' | 'Não'>('Todos');
  const [visaVerifyFilter, setVisaVerifyFilter] = useState<'Todos' | 'Verificado' | 'A verificar'>('Todos');
  const [expandedVisaId, setExpandedVisaId] = useState<string | null>(null);
  const [savingVisaId, setSavingVisaId] = useState<string | null>(null);

  const [presets, setPresets] = useState<LegalFilterPreset[]>(() => {
    try {
      const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as LegalFilterPreset[]) : [];
    } catch {
      return [];
    }
  });

  // Estado de modais/confirmação da Base Legal

  // Modal genérico de confirmação para exclusões e recusas
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    description: string;
    details?: string[];
    confirmLabel: string;
    tone?: 'danger' | 'warning' | 'primary';
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Norma: Criação/Edição completa + IA + Vínculos + Histórico
  const [editingSource, setEditingSource] = useState<LegalSource | null>(null);
  const [isNewSource, setIsNewSource] = useState(false);
  const [normaNewText, setNormaNewText] = useState('');
  const [normaAttachment, setNormaAttachment] = useState<{
    name: string;
    fileBase64: string;
    mimeType: string;
  } | null>(null);
  const [normaAiDraft, setNormaAiDraft] = useState<(AiResponseMeta & {
    possuiAtualizacao?: boolean;
    situacaoAtual?: string;
    artigosExtraidos: string;
    resumoExecutivo: string;
    explicacaoCliente: string;
    impactosVistos: string[];
    divergencias: string[];
    fontesCitadas?: string[];
    fontesOnline?: Array<{ titulo: string; url: string }>;
  }) | null>(null);
  const [normaAiLoading, setNormaAiLoading] = useState(false);
  const [normaAiProgress, setNormaAiProgress] = useState<string | null>(null);
  const [normaAiError, setNormaAiError] = useState<string | null>(null);

  // Modais de consulta Base Legal & Catálogo SERMIG
  const [usageSource, setUsageSource] = useState<LegalSource | null>(null);
  const [historySource, setHistorySource] = useState<LegalSource | null>(null);
  const [compareHistIdx, setCompareHistIdx] = useState<number>(0);
  const [legalDrawerData, setLegalDrawerData] = useState<{ title: string; sources: LegalSource[] } | null>(null);
  const [editingVisa, setEditingVisa] = useState<VisaCategory | null>(null);
  const [isNewVisa, setIsNewVisa] = useState(false);
  const [savingVisaModal, setSavingVisaModal] = useState(false);
  const [editingRequirement, setEditingRequirement] = useState<{
    req: VisaRequirement;
    visaLabel: string;
    isNew: boolean;
  } | null>(null);
  const [savingReqModal, setSavingReqModal] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (editingSource) setEditingSource(null);
      else if (usageSource) setUsageSource(null);
      else if (historySource) setHistorySource(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingSource, usageSource, historySource]);

  const visaStats = useMemo(() => {
    const verified = visaCategories.filter((v) => v.statusVerificacao === 'Verificado').length;
    const insideChile = visaCategories.filter((v) => v.permiteDentroChile === 'Sim').length;
    return {
      total: visaCategories.length,
      verified,
      pending: visaCategories.length - verified,
      insideChile,
      totalRequirements: visaRequirements.length,
    };
  }, [visaCategories, visaRequirements]);

  const openNewVisaModal = () => {
    setIsNewVisa(true);
    setEditingVisa({
      id: makeId('visa'),
      codigo: '',
      nomeEspanhol: '',
      nomePortugues: '',
      descricao: '',
      publicoAlvo: '',
      permiteDentroChile: 'Não',
      vigenciaMeses: 24,
      levaDefinitiva: true,
      mesesDefinitiva: 24,
      permiteTrabalhar: true,
      exigeRenda: false,
      brasileirosElegiveis: true,
      ativo: true,
      fonteUrl: 'https://serviciomigraciones.cl/residencia-temporal/',
      ultimaVerificacao: toIsoDate(new Date()),
      statusVerificacao: 'Verificado',
      legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022'],
    });
  };

  const handleSaveVisaCategory = async (visa: VisaCategory) => {
    setSavingVisaModal(true);
    setErrorMsg(null);
    try {
      const prevVisa = isNewVisa ? null : visaCategories.find((v) => v.id === visa.id) || null;
      await saveDocumentAudited(
        'visaCategories',
        visa.id,
        {
          ...visa,
          ultimaVerificacao: toIsoDate(new Date()),
        } as unknown as Record<string, unknown>,
        isNewVisa,
        role,
        isNewVisa ? 'criar_subcategoria_sermig' : 'editar_subcategoria_sermig',
        prevVisa,
      );
      setEditingVisa(null);
      setFeedback(
        isNewVisa
          ? `Subcategoria SERMIG "${visa.nomePortugues}" cadastrada com sucesso.`
          : `Subcategoria SERMIG "${visa.nomePortugues}" atualizada com sucesso.`,
      );
      await onRefreshPublic();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao salvar subcategoria SERMIG.');
    } finally {
      setSavingVisaModal(false);
    }
  };

  const openNewRequirementModal = (visa: VisaCategory) => {
    const existingCount = visaRequirements.filter((r) => r.visaCategoryId === visa.id).length;
    setEditingRequirement({
      visaLabel: `Cód. ${visa.codigo} — ${visa.nomePortugues}`,
      isNew: true,
      req: {
        id: makeId('req'),
        visaCategoryId: visa.id,
        nomeDocumento: '',
        categoriaDoc: 'Imigração Chile',
        descricao: '',
        comoObterInstrucoes: '',
        comoObterUrl: visa.fonteUrl || 'https://serviciomigraciones.cl',
        obrigatorio: true,
        peso: 4,
        ordemPrioridadeEmissao: Math.min(30, existingCount + 1),
        exigeApostila: false,
        exigeTraducao: false,
        validadeDias: 0,
        orgaoEmissor: 'SERMIG Chile',
      },
    });
  };

  const handleSaveVisaRequirement = async (req: VisaRequirement) => {
    if (!editingRequirement) return;
    setSavingReqModal(true);
    setErrorMsg(null);
    try {
      const prevReq = editingRequirement.isNew
        ? null
        : visaRequirements.find((item) => item.id === req.id) || null;
      await saveDocumentAudited(
        'visaRequirements',
        req.id,
        req as unknown as Record<string, unknown>,
        editingRequirement.isNew,
        role,
        editingRequirement.isNew ? 'criar_requisito_sermig' : 'editar_requisito_sermig',
        prevReq,
      );
      setEditingRequirement(null);
      setFeedback(
        editingRequirement.isNew
          ? `Requisito "${req.nomeDocumento}" adicionado com sucesso.`
          : `Requisito "${req.nomeDocumento}" atualizado com sucesso.`,
      );
      await onRefreshPublic();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao salvar requisito documental.');
    } finally {
      setSavingReqModal(false);
    }
  };

  const handleCopyVisaChecklist = async (visa: VisaCategory, reqs: VisaRequirement[]) => {
    const ordered = [...reqs].sort((a, b) => a.ordemPrioridadeEmissao - b.ordemPrioridadeEmissao);
    const lines = [
      `CHECKLIST SERMIG — Cód. ${visa.codigo} (${visa.nomePortugues})`,
      `Regra de protocolo: ${
        visa.permiteDentroChile === 'Sim'
          ? 'Permite dentro do Chile'
          : visa.permiteDentroChile === 'Condicional'
            ? 'Condicional (validar exceção legal)'
            : 'Somente do exterior (Art. 69 Ley Nº 21.325)'
      }`,
      '',
      ...ordered.map((r, idx) => {
        const flags = [
          r.obrigatorio ? 'Obrigatório' : 'Opcional',
          r.exigeApostila ? 'Apostila CNJ' : null,
          r.exigeTraducao ? 'Tradução oficial' : null,
          r.validadeDias > 0 ? `Validade ${r.validadeDias}d` : null,
        ]
          .filter(Boolean)
          .join(' · ');
        return `${idx + 1}. ${r.nomeDocumento} (${flags})`;
      }),
      visa.fonteUrl ? `\nFonte oficial SERMIG: ${visa.fonteUrl}` : '',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setFeedback(`Checklist da subcategoria Cód. ${visa.codigo} copiado para a área de transferência.`);
    } catch {
      setErrorMsg('Não foi possível copiar o checklist automaticamente neste navegador.');
    }
  };

  useEffect(() => {
    setNormaAiError(null);
    if (!editingSource?.id) {
      setNormaAiDraft(null);
      setNormaAttachment(null);
      return;
    }
    const cached = loadAiDraftCache<
      AiResponseMeta & {
        possuiAtualizacao?: boolean;
        situacaoAtual?: string;
        artigosExtraidos: string;
        resumoExecutivo: string;
        explicacaoCliente: string;
        impactosVistos: string[];
        divergencias: string[];
        fontesCitadas?: string[];
        fontesOnline?: Array<{ titulo: string; url: string }>;
      }
    >(`norma_${editingSource.id}`);
    setNormaAiDraft(cached);
    setNormaAttachment(null);
  }, [editingSource?.id]);

  const diasAlerta = empresa.diasAlertaRevisaoLegal || 90;

  const isSourceOutdated = (s: LegalSource): boolean => isLegalSourceOutdated(s, diasAlerta);

  // Mapeamento de onde cada norma é usada no sistema
  const computeUsagesForSource = (s: LegalSource) => {
    const linkedVisas = visaCategories.filter(
      (v) =>
        (v.legalSourceIds && v.legalSourceIds.includes(s.id)) ||
        (s.tags || []).some((t) => v.codigo === t || v.nomePortugues.toLowerCase().includes(t.toLowerCase())),
    );
    const linkedVisaIds = new Set(linkedVisas.map((v) => v.id));
    const linkedReqs = visaRequirements.filter((r) => linkedVisaIds.has(r.visaCategoryId));
    const linkedRules = (activeDiagnosticRules?.regras || []).filter((r) => r.legalSourceId === s.id);
    const linkedTemplates = documentTemplates.filter(
      (tpl) =>
        (s.documentTemplateIds && s.documentTemplateIds.includes(tpl.id)) ||
        tpl.conteudoHtml.toLowerCase().includes(s.numeroAno.toLowerCase()),
    );
    const activeCasesAffected = cases.filter(
      (c) => !c.arquivado && !c.encerradoEm && c.visaCategoryId && linkedVisaIds.has(c.visaCategoryId),
    );
    return {
      linkedVisas,
      linkedReqs,
      linkedRules,
      linkedTemplates,
      deadlineTipos: s.deadlineTipos || [],
      activeCasesAffected,
    };
  };

  const healthStats = useMemo(() => {
    let vigente = 0;
    let aVerificar = 0;
    let alterada = 0;
    let revogada = 0;
    let outdated = 0;
    let missingLink = 0;
    let unlinked = 0;
    for (const s of legalSources) {
      if (s.statusVigencia === 'Vigente') vigente++;
      else if (s.statusVigencia === 'A verificar') aVerificar++;
      else if (s.statusVigencia === 'Alterada') alterada++;
      else if (s.statusVigencia === 'Revogada') revogada++;
      if (isSourceOutdated(s)) outdated++;
      if (!s.linkOficial?.trim()) missingLink++;
      const u = computeUsagesForSource(s);
      if (u.linkedVisas.length === 0 && u.linkedRules.length === 0 && u.linkedTemplates.length === 0) unlinked++;
    }
    return { vigente, aVerificar, alterada, revogada, outdated, missingLink, unlinked };
  }, [legalSources, visaCategories, activeDiagnosticRules, documentTemplates, diasAlerta]);

  const filteredLegal = useMemo(() => {
    let list = [...legalSources];
    if (filterPais !== 'Todos') list = list.filter((s) => s.pais === filterPais);
    if (filterTipo !== 'Todos') list = list.filter((s) => s.tipo === filterTipo);
    if (filterStatus !== 'Todos') list = list.filter((s) => s.statusVigencia === filterStatus);
    if (onlyFav) list = list.filter((s) => (s.favoritoPorUids || []).includes(userProfile.uid));
    if (onlyOutdated) list = list.filter((s) => isSourceOutdated(s));
    if (searchLegal.trim()) {
      const q = searchLegal.toLowerCase();
      list = list.filter(
        (s) =>
          s.titulo.toLowerCase().includes(q) ||
          s.numeroAno.toLowerCase().includes(q) ||
          s.artigos.toLowerCase().includes(q) ||
          (s.artigosEstruturados || []).some(
            (a) => a.numero.toLowerCase().includes(q) || a.resumo.toLowerCase().includes(q),
          ) ||
          s.tags.some((t) => t.toLowerCase().includes(q)),
      );
    }
    list.sort((a, b) => {
      if (sortOrder === 'titulo') return a.titulo.localeCompare(b.titulo, 'pt-BR');
      const ta = Date.parse(a.ultimaVerificacao || '1970-01-01');
      const tb = Date.parse(b.ultimaVerificacao || '1970-01-01');
      return sortOrder === 'verificacao_asc' ? ta - tb : tb - ta;
    });
    return list;
  }, [legalSources, filterPais, filterTipo, filterStatus, onlyFav, onlyOutdated, searchLegal, sortOrder, userProfile.uid, diasAlerta]);

  const handleSavePreset = () => {
    const next: LegalFilterPreset = {
      id: makeId('pre'),
      nome: `${filterPais !== 'Todos' ? filterPais : 'Todos países'} · ${filterStatus}`,
      pais: filterPais,
      tipo: filterTipo,
      status: filterStatus,
      onlyFav,
      q: searchLegal,
    };
    const updated = [next, ...presets].slice(0, 6);
    setPresets(updated);
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota or private-browsing restrictions; keep presets active in memory.
    }
    setFeedback('Filtro salvo nos seus favoritos locais!');
  };

  const handleApplyPreset = (p: LegalFilterPreset) => {
    setFilterPais(p.pais);
    setFilterTipo(p.tipo);
    setFilterStatus(p.status);
    setOnlyFav(p.onlyFav);
    setSearchLegal(p.q);
  };

  const filteredVisas = useMemo(() => {
    const q = visaSearch.trim().toLowerCase();
    return visaCategories.filter((v) => {
      if (visaInsideFilter !== 'Todos' && v.permiteDentroChile !== visaInsideFilter) return false;
      if (visaVerifyFilter !== 'Todos' && v.statusVerificacao !== visaVerifyFilter) return false;
      if (!q) return true;
      const reqMatch = visaRequirements.some(
        (r) =>
          r.visaCategoryId === v.id &&
          (r.nomeDocumento.toLowerCase().includes(q) || (r.descricao || '').toLowerCase().includes(q)),
      );
      return (
        v.codigo.toLowerCase().includes(q) ||
        v.nomePortugues.toLowerCase().includes(q) ||
        v.nomeEspanhol.toLowerCase().includes(q) ||
        (v.descricao || '').toLowerCase().includes(q) ||
        reqMatch
      );
    });
  }, [visaCategories, visaRequirements, visaSearch, visaInsideFilter, visaVerifyFilter]);

  const handleToggleFavorite = async (s: LegalSource) => {
    setErrorMsg(null);
    try {
      const cur = s.favoritoPorUids || [];
      const next = cur.includes(userProfile.uid)
        ? cur.filter((id) => id !== userProfile.uid)
        : [...cur, userProfile.uid];
      await saveDocumentAudited(
        'legalSources',
        s.id,
        { ...s, favoritoPorUids: next },
        false,
        role,
        'favorito_norma',
      );
      await onRefreshPublic();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível atualizar favorito da norma.');
    }
  };

  // Exclusão de norma na Base Legal

  const requestDeleteLegalSource = (s: LegalSource) => {
    const usages = computeUsagesForSource(s);
    setConfirmModal({
      title: 'Excluir norma da Base Legal',
      description: `Confirma a exclusão da norma "${s.titulo}"? Recomendamos alterar o status para "Revogada" se houver processos históricos vinculados.`,
      details: [
        `Subcategorias SERMIG vinculadas: ${usages.linkedVisas.length}`,
        `Regras do diagnóstico: ${usages.linkedRules.length}`,
        `Casos ativos potencialmente afetados: ${usages.activeCasesAffected.length}`,
      ],
      confirmLabel: 'Excluir norma',
      tone: 'danger',
      onConfirm: async () => {
        setErrorMsg(null);
        await deleteDocumentAudited('legalSources', s.id, role, {
          titulo: s.titulo,
          numeroAno: s.numeroAno,
          pais: s.pais,
        });
        if (editingSource?.id === s.id) setEditingSource(null);
        setFeedback(`Norma "${s.titulo}" excluída da Base Legal.`);
        await Promise.all([onRefresh(), onRefreshPublic()]);
      },
    });
  };

  // ===========================================================================
  // Base Legal & Versionamento & Impacto
  // ===========================================================================
  const openNewNormModal = () => {
    setIsNewSource(true);
    setNormaNewText('');
    setNormaAiDraft(null);
    setEditingSource({
      id: makeId('leg'),
      titulo: '',
      tipo: 'Lei',
      pais: 'Chile',
      numeroAno: '',
      orgaoEmissor: '',
      artigos: '',
      artigosEstruturados: [],
      resumoPortugues: '',
      explicacaoCliente: '',
      textoIntegral: '',
      tags: [],
      linkOficial: '',
      versao: '1.0',
      statusVigencia: 'A verificar',
      historicoVersoes: [],
    });
  };

  const handleVerifySource = async (s: LegalSource) => {
    setErrorMsg(null);
    try {
      await saveDocumentAudited(
        'legalSources',
        s.id,
        {
          ...s,
          statusVigencia: 'Vigente',
          ultimaVerificacao: toIsoDate(new Date()),
          responsavelVerificacao: userProfile.nome || userProfile.email,
        },
        false,
        role,
        'verificar_norma',
      );
      setFeedback(`Norma "${s.titulo}" marcada como verificada e vigente.`);
      await onRefreshPublic();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível marcar a norma como verificada.');
    }
  };

  const handleCheckLiveSermigLinks = async (targetSources?: LegalSource[]) => {
    if (checkingLiveLinks) return;
    const list = (targetSources && targetSources.length > 0 ? targetSources : legalSources).filter(
      (s) => s.statusVigencia !== 'Revogada',
    );
    if (list.length === 0) {
      setFeedback('Nenhuma norma ativa encontrada para verificação de conectividade SERMIG/BCN.');
      return;
    }
    setCheckingLiveLinks(true);
    setErrorMsg(null);
    try {
      const report = await checkSermigOfficialLinksLive(
        list.map((s) => ({
          id: s.id,
          titulo: s.titulo,
          url: s.linkOficial || '',
        })),
      );
      setLiveCheckMap((prev) => {
        const next = { ...prev };
        for (const item of report.results) {
          next[item.id] = item;
        }
        return next;
      });
      if (!targetSources) {
        setLiveCheckSummary(report.summary);
        setLiveCheckedAt(report.checkedAt);
      }
      const reachable = report.summary.online + report.summary.redirect;
      const modeNote =
        report.verificationMode === 'browser_fallback'
          ? ' (verificação direta pelo navegador)'
          : ' (verificação HTTP ao vivo pelo servidor)';
      setFeedback(
        `Monitoramento SERMIG/BCN concluído${modeNote}: ${reachable} de ${report.summary.total} fonte(s) oficial(is) respondendo online` +
          (report.summary.degraded > 0 ? `, ${report.summary.degraded} com restrição WAF/rede` : '') +
          (report.summary.unreachable + report.summary.invalidUrl > 0
            ? `, ${report.summary.unreachable + report.summary.invalidUrl} com link a revisar.`
            : '.'),
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível verificar os portais oficiais SERMIG/BCN.',
      );
    } finally {
      setCheckingLiveLinks(false);
    }
  };

  const handleBatchVerifyPendingNorms = async () => {
    if (batchVerifying) return;
    const pending = legalSources.filter(
      (s) => s.statusVigencia !== 'Revogada' && (s.statusVigencia === 'A verificar' || isSourceOutdated(s)),
    );
    if (pending.length === 0) {
      setFeedback('Todas as normas ativas já estão verificadas e dentro do prazo de revisão.');
      return;
    }
    setBatchVerifying(true);
    setErrorMsg(null);
    try {
      const todayIso = toIsoDate(new Date());
      const verifier = userProfile.nome || userProfile.email;
      for (const src of pending) {
        const live = liveCheckMap[src.id];
        const nextLink =
          live?.status === 'redirect' && live.resolvedUrl && live.resolvedUrl.startsWith('https://')
            ? live.resolvedUrl
            : src.linkOficial;
        await saveDocumentAudited(
          'legalSources',
          src.id,
          {
            ...src,
            linkOficial: nextLink,
            statusVigencia: 'Vigente',
            ultimaVerificacao: todayIso,
            responsavelVerificacao: verifier,
          },
          false,
          role,
          'verificacao_lote_sermig',
        );
      }
      await Promise.all([onRefresh(), onRefreshPublic()]);
      setFeedback(`${pending.length} norma(s) oficial(is) confirmada(s) como Vigente(s) e atualizada(s).`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Falha ao confirmar normas pendentes em lote.',
      );
    } finally {
      setBatchVerifying(false);
    }
  };

  const handleSelectNormaFile = async (file: File) => {
    setErrorMsg(null);
    try {
      const prepared = await prepareAiAttachment(file, {
        fallbackMimeType: 'application/pdf',
      });
      setNormaAttachment({
        name: file.name,
        fileBase64: prepared.fileBase64,
        mimeType: prepared.mimeType,
      });
    } catch (err) {
      setErrorMsg(sanitizeClientAiError(err));
    }
  };

  const handleSyncOfficialBase = async () => {
    if (syncingOfficial) return;
    setSyncingOfficial(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const result = await syncOfficialLegalCatalog(role);
      await Promise.all([onRefresh(), onRefreshPublic()]);
      if (result.updatedSources === 0 && result.updatedVisas === 0 && result.updatedRequirements === 0) {
        setFeedback('Base oficial SERMIG/BCN já está sincronizada (normas personalizadas preservadas).');
      } else {
        setFeedback(
          `Base oficial sincronizada: ${result.updatedSources} norma(s), ${result.updatedVisas} subcategoria(s) de visto e ${result.updatedRequirements} requisito(s) atualizados.`,
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao sincronizar base oficial.');
    } finally {
      setSyncingOfficial(false);
    }
  };

  const handleAnalyzeNormaIa = async (forceRefresh = false) => {
    if (
      !editingSource ||
      normaAiLoading ||
      (!normaNewText.trim() && !normaAttachment && !editingSource.arquivoPdfUrl)
    ) {
      return;
    }
    setNormaAiLoading(true);
    setNormaAiProgress('Analisando norma...');
    setNormaAiError(null);
    setErrorMsg(null);
    try {
      const res = await callAiEndpoint<
        AiResponseMeta & {
          artigosExtraidos: string;
          resumoExecutivo: string;
          explicacaoCliente: string;
          impactosVistos: string[];
          divergencias: string[];
        }
      >(
        '/api/ai/norma',
        {
          currentSource: compactSourceForAi(editingSource),
          newText: normaNewText,
          fileBase64: normaAttachment?.fileBase64,
          mimeType: normaAttachment?.mimeType,
          arquivoUrl: !normaAttachment && editingSource.arquivoPdfUrl ? editingSource.arquivoPdfUrl : undefined,
        },
        {
          onProgress: (msg) => setNormaAiProgress(msg),
          bypassCache: forceRefresh,
        },
      );
      setNormaAiDraft(res);
      saveAiDraftCache(`norma_${editingSource.id}`, res);
    } catch (err) {
      const msg = sanitizeClientAiError(err);
      setNormaAiError(msg);
      setErrorMsg(msg);
    } finally {
      setNormaAiLoading(false);
      setNormaAiProgress(null);
    }
  };

  const handleVerifyNormaOnlineIa = async (targetSource?: LegalSource, forceRefresh = false) => {
    const src = targetSource || editingSource;
    if (!src || normaAiLoading) return;
    if (targetSource) {
      setIsNewSource(false);
      setEditingSource(targetSource);
    }
    setNormaAiLoading(true);
    setNormaAiProgress('Consultando SERMIG e BCN LeyChile online...');
    setNormaAiError(null);
    setErrorMsg(null);
    try {
      const res = await callAiEndpoint<
        AiResponseMeta & {
          possuiAtualizacao: boolean;
          situacaoAtual: string;
          artigosExtraidos: string;
          resumoExecutivo: string;
          explicacaoCliente: string;
          impactosVistos: string[];
          divergencias: string[];
          fontesCitadas: string[];
          fontesOnline?: Array<{ titulo: string; url: string }>;
        }
      >(
        '/api/ai/norma-verificar',
        { currentSource: compactSourceForAi(src) },
        { onProgress: (msg) => setNormaAiProgress(msg), bypassCache: forceRefresh },
      );
      setNormaAiDraft(res);
      saveAiDraftCache(`norma_${src.id}`, res);
    } catch (err) {
      const msg = sanitizeClientAiError(err);
      setNormaAiError(msg);
      setErrorMsg(msg);
    } finally {
      setNormaAiLoading(false);
      setNormaAiProgress(null);
    }
  };

  const handlePublishNormaUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSource) return;
    setErrorMsg(null);
    try {
      const prevSource = legalSources.find((x) => x.id === editingSource.id);
      const nextVerNum = isNewSource
        ? editingSource.versao || '1.0'
        : (Number.parseFloat(editingSource.versao || '1.0') + 0.1).toFixed(1);
      const hist = editingSource.historicoVersoes || [];
      const nextHist = isNewSource
        ? hist
        : [
            ...hist,
            {
              versao: prevSource?.versao || editingSource.versao || '1.0',
              data: toIsoDate(new Date()),
              resumo: prevSource?.resumoPortugues || editingSource.resumoPortugues,
              textoSnapshot: prevSource?.textoIntegral || editingSource.textoIntegral,
            },
          ];

      const updated: LegalSource = {
        ...editingSource,
        titulo: editingSource.titulo.trim(),
        linkOficial: (editingSource.linkOficial || '').trim(),
        artigos: normaAiDraft?.artigosExtraidos || editingSource.artigos,
        resumoPortugues: normaAiDraft?.resumoExecutivo || editingSource.resumoPortugues,
        explicacaoCliente: normaAiDraft?.explicacaoCliente || editingSource.explicacaoCliente,
        textoIntegral: normaNewText.trim() || editingSource.textoIntegral,
        versao: nextVerNum,
        ultimaVerificacao: toIsoDate(new Date()),
        responsavelVerificacao: userProfile.nome || userProfile.email,
        historicoVersoes: nextHist,
      };
      await saveDocumentAudited(
        'legalSources',
        updated.id,
        updated as unknown as Record<string, unknown>,
        isNewSource,
        role,
        isNewSource ? 'criar_norma' : 'atualizar_norma',
        prevSource || null,
      );

      // Gerar tasks automáticas de revisão para casos ativos afetados se norma mudou
      let tasksCreated = 0;
      if (!isNewSource) {
        const usages = computeUsagesForSource(updated);
        for (const cs of usages.activeCasesAffected.slice(0, 15)) {
          const tId = makeId('task');
          const t: Task = {
            id: tId,
            titulo: `[Revisão Normativa] Verificar impacto de ${updated.numeroAno || updated.titulo}`,
            descricao: `Norma atualizada para v${nextVerNum} (${updated.statusVigencia}). Conferir requisitos e parecer do caso "${cs.titulo}".`,
            caseId: cs.id,
            clientId: cs.clientId,
            prazo: toIsoDate(new Date(Date.now() + 3 * 86400000)),
            prioridade: 'Alta',
            status: 'Pendente',
            createdAt: new Date().toISOString(),
          };
          await saveDocumentAudited('tasks', tId, t as unknown as Record<string, unknown>, true, role, 'revisao_norma_caso');
          tasksCreated++;
        }
      }

      clearAiDraftCache(`norma_${editingSource.id}`);
      setEditingSource(null);
      setNormaAiDraft(null);
      setNormaNewText('');
      setNormaAttachment(null);
      setIsNewSource(false);
      setFeedback(
        isNewSource
          ? `Norma "${updated.titulo}" cadastrada com sucesso.`
          : `Norma "${updated.titulo}" publicada na versão ${nextVerNum}.${
              tasksCreated > 0 ? ` ${tasksCreated} tarefa(s) de revisão criada(s) para casos afetados.` : ''
            }`,
      );
      await Promise.all([onRefresh(), onRefreshPublic()]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível salvar a norma na Base Legal.',
      );
    }
  };

  const handleRestoreNormaVersion = async (src: LegalSource, histEntry: NonNullable<LegalSource['historicoVersoes']>[number]) => {
    setErrorMsg(null);
    try {
      const nextVer = (Number.parseFloat(src.versao || '1.0') + 0.1).toFixed(1);
      const restored: LegalSource = {
        ...src,
        resumoPortugues: histEntry.resumo,
        textoIntegral: histEntry.textoSnapshot ?? src.textoIntegral,
        versao: nextVer,
        historicoVersoes: [
          ...(src.historicoVersoes || []),
          {
            versao: src.versao,
            data: toIsoDate(new Date()),
            resumo: src.resumoPortugues,
            textoSnapshot: src.textoIntegral,
          },
        ],
      };
      await saveDocumentAudited(
        'legalSources',
        src.id,
        restored as unknown as Record<string, unknown>,
        false,
        role,
        `restaurar_norma_${histEntry.versao}`,
        src,
      );
      setHistorySource(null);
      setFeedback(`Versão ${histEntry.versao} restaurada como v${nextVer}.`);
      await onRefreshPublic();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível restaurar a versão anterior da norma.');
    }
  };

  if (role === 'assistente') {
    return (
      <div
        className="border border-slate-200 dark:border-[#1E2E47] p-8 text-center text-sm text-slate-600 dark:text-slate-300"
        style={{ backgroundColor: 'var(--color-surface)', borderRadius: 'var(--card-radius, 12px)' }}
      >
        Acesso restrito a Administradores e Consultores.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {(tab === 'legal' || tab === 'vistos') && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Base Legal &amp; Catálogo SERMIG
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Leis, decretos, portais oficiais, subcategorias de vistos e requisitos migratórios
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tab === 'legal' && (
              <button
                type="button"
                disabled={checkingLiveLinks}
                onClick={() => void handleCheckLiveSermigLinks()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                <Wifi className={`w-3.5 h-3.5 ${checkingLiveLinks ? 'animate-pulse text-[var(--color-primary)]' : 'text-emerald-600'}`} />
                {checkingLiveLinks ? 'Testando Portais SERMIG/BCN...' : 'Verificar Links SERMIG (Ao Vivo)'}
              </button>
            )}
            {tab === 'legal' && (healthStats.aVerificar > 0 || healthStats.outdated > 0) && (
              <button
                type="button"
                disabled={batchVerifying}
                onClick={() => void handleBatchVerifyPendingNorms()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/60 disabled:opacity-50"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {batchVerifying ? 'Confirmando...' : 'Confirmar Pendentes'}
              </button>
            )}
            <button
              type="button"
              disabled={syncingOfficial}
              onClick={() => void handleSyncOfficialBase()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingOfficial ? 'animate-spin' : ''}`} />
              {syncingOfficial ? 'Sincronizando...' : 'Sincronizar Base SERMIG/BCN'}
            </button>
            {tab === 'legal' && (
              <button
                type="button"
                onClick={openNewNormModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                Nova Norma / Portal
              </button>
            )}
            {tab === 'vistos' && (role === 'admin' || role === 'consultor') && (
              <button
                type="button"
                onClick={openNewVisaModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                Nova Subcategoria
              </button>
            )}
          </div>
        </div>
      )}

      {tab === 'legal' && liveCheckSummary && (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0F1629] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5 text-emerald-600" />
              Status ao vivo SERMIG / BCN
            </span>
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              {liveCheckSummary.online} online
            </span>
            {liveCheckSummary.redirect > 0 && (
              <span className="text-sky-700 dark:text-sky-400 font-semibold">
                {liveCheckSummary.redirect} redirecionada(s)
              </span>
            )}
            {liveCheckSummary.degraded > 0 && (
              <span className="text-amber-700 dark:text-amber-400 font-semibold">
                {liveCheckSummary.degraded} protegida(s) por WAF
              </span>
            )}
            {liveCheckSummary.unreachable + liveCheckSummary.invalidUrl > 0 && (
              <span className="text-[#C82333] dark:text-red-400 font-semibold">
                {liveCheckSummary.unreachable + liveCheckSummary.invalidUrl} com link a revisar
              </span>
            )}
          </div>
          {liveCheckedAt && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Checado em {new Date(liveCheckedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          )}
        </div>
      )}

      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-[#1E293B] overflow-x-auto">
        {[
          ...(sectionGroup === 'todos'
            ? [{ id: 'parceiros', label: `Rede de Parceiros & Propostas (${partners.length})` }]
            : []),
          { id: 'legal', label: `Base Legal (${legalSources.length})` },
          { id: 'vistos', label: `Vistos & Requisitos (${visaCategories.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as LegalTabKey)}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'border-[var(--color-primary)] text-[var(--color-primary)] dark:text-[#60A5FA] dark:border-[#60A5FA]'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-xs text-emerald-900 dark:text-emerald-200 font-medium flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Fechar aviso"
            className="text-emerald-700 dark:text-emerald-300 hover:opacity-75"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 text-xs text-[#C82333] dark:text-red-300 font-medium flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Fechar erro"
            className="text-red-700 dark:text-red-300 hover:opacity-75"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {tab === 'parceiros' && (
        <PartnerNetworkWorkspace
          role={role}
          userProfile={userProfile}
          empresa={empresa}
          partners={partners}
          partnerProposals={partnerProposals}
          legalSources={legalSources}
          requestedQuickCreatePartnerSeq={requestedQuickCreatePartnerSeq}
          onOpenProspectionB2B={onOpenProspectionB2B}
          onRefresh={onRefresh}
          onRefreshPublic={onRefreshPublic}
        />
      )}

      {/* BASE LEGAL */}
      {tab === 'legal' && (
        <div className="space-y-4">
          {/* Painel Saúde da Base Legal */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            <button
              type="button"
              onClick={() => {
                setFilterStatus(filterStatus === 'Vigente' ? 'Todos' : 'Vigente');
                setOnlyOutdated(false);
              }}
              className={`text-left bg-white dark:bg-[#0D1422] border rounded-xl p-3 transition-colors min-w-0 ${
                filterStatus === 'Vigente' && !onlyOutdated ? 'border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/40' : 'border-slate-200 dark:border-[#1E2E47] hover:border-slate-300'
              }`}
            >
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">Vigentes</p>
              <p className="text-lg font-bold text-[#1E7E34] dark:text-emerald-400 tabular-nums">{healthStats.vigente}</p>
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterStatus(filterStatus === 'A verificar' ? 'Todos' : 'A verificar');
                setOnlyOutdated(false);
              }}
              className={`text-left bg-white dark:bg-[#0D1422] border rounded-xl p-3 transition-colors min-w-0 ${
                filterStatus === 'A verificar' ? 'border-amber-400 bg-amber-50/40 dark:bg-amber-950/40' : 'border-slate-200 dark:border-[#1E2E47] hover:border-slate-300'
              }`}
            >
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">A verificar</p>
              <p className="text-lg font-bold text-amber-700 dark:text-amber-300 tabular-nums">{healthStats.aVerificar}</p>
            </button>
            <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-3 min-w-0">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">Alteradas / Revog.</p>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {healthStats.alterada} / {healthStats.revogada}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setOnlyOutdated((v) => !v);
                setFilterStatus('Todos');
              }}
              className={`text-left bg-white dark:bg-[#0D1422] border rounded-xl p-3 transition-colors min-w-0 ${
                onlyOutdated ? 'border-[#C82333] bg-red-50/40 dark:bg-red-950/40' : 'border-slate-200 dark:border-[#1E2E47] hover:border-slate-300'
              }`}
            >
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">Revisão &gt; {diasAlerta}d</p>
              <p className="text-lg font-bold text-[#C82333] dark:text-red-400 tabular-nums">{healthStats.outdated}</p>
            </button>
            <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-3 min-w-0">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">Sem link oficial</p>
              <p className="text-lg font-bold text-slate-700 dark:text-slate-200 tabular-nums">{healthStats.missingLink}</p>
            </div>
            <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-3 min-w-0">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">Sem vínculos</p>
              <p className="text-lg font-bold text-slate-700 dark:text-slate-200 tabular-nums">{healthStats.unlinked}</p>
            </div>
          </div>

          {/* Busca, Filtros Avançados e Favoritos */}
          <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5">
              <div className="sm:col-span-2 lg:col-span-3 xl:col-span-2 relative min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchLegal}
                  onChange={(e) => setSearchLegal(e.target.value)}
                  placeholder="Buscar por título, nº/ano, artigo ou tag..."
                  className="w-full min-w-0 pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs"
                />
              </div>
              <select
                value={filterPais}
                onChange={(e) => setFilterPais(e.target.value)}
                className="w-full min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs"
              >
                <option value="Todos">País: Todos</option>
                <option value="Chile">Chile</option>
                <option value="Brasil">Brasil</option>
                <option value="Mercosul">Mercosul</option>
              </select>
              <select
                value={filterTipo}
                onChange={(e) => setFilterTipo(e.target.value)}
                className="w-full min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs"
              >
                <option value="Todos">Tipo: Todos</option>
                <option value="Lei">Lei</option>
                <option value="Decreto">Decreto</option>
                <option value="Resolução">Resolução</option>
                <option value="Circular">Circular</option>
                <option value="Acordo Internacional">Acordo Internacional</option>
                <option value="Portal Oficial">Portal Oficial</option>
                <option value="Jurisprudência">Jurisprudência</option>
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs"
              >
                <option value="Todos">Status: Todos</option>
                <option value="Vigente">Vigente</option>
                <option value="A verificar">A verificar</option>
                <option value="Alterada">Alterada</option>
                <option value="Revogada">Revogada</option>
              </select>
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
                className="w-full min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs"
              >
                <option value="verificacao_asc">Mais antiga primeiro</option>
                <option value="verificacao_desc">Mais recente primeiro</option>
                <option value="titulo">Ordem alfabética</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyFav((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold ${
                    onlyFav ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800/60 text-amber-900 dark:text-amber-300' : 'border-slate-300 dark:border-[#2C3F5E] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                  Apenas Favoritas
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyOutdated((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold ${
                    onlyOutdated ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800/60 text-[#C82333] dark:text-red-400' : 'border-slate-300 dark:border-[#2C3F5E] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Revisão Vencida (&gt; {diasAlerta}d)
                </button>
                <button
                  type="button"
                  onClick={handleSavePreset}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-50 dark:hover:bg-[#162238]"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  Salvar filtro atual
                </button>
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleApplyPreset(p)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#162238] border border-slate-200 dark:border-[#1E2E47] text-slate-700 dark:text-slate-200 hover:bg-slate-200"
                  >
                    {p.nome}
                  </button>
                ))}
              </div>
              <span className="text-slate-500 dark:text-slate-400 tabular-nums">{filteredLegal.length} norma(s) exibida(s)</span>
            </div>
          </div>

          <div className="space-y-3">
            {filteredLegal.map((s) => {
              const outdated = isSourceOutdated(s);
              const isFav = (s.favoritoPorUids || []).includes(userProfile.uid);
              const usages = computeUsagesForSource(s);
              return (
                <div
                  key={s.id}
                  className={`bg-white dark:bg-[#0D1422] border rounded-xl p-5 space-y-2.5 ${
                    s.statusVigencia === 'Revogada' ? 'border-slate-300 dark:border-[#2C3F5E] opacity-80 bg-slate-50 dark:bg-[#111C30]' : 'border-slate-200 dark:border-[#1E2E47]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <span className={getJurisdictionTextClass(s.pais)}>{getJurisdictionLabel(s.pais)}</span> · {s.tipo} ·{' '}
                        {s.numeroAno || 'Portal'} · v{s.versao} ·{' '}
                        <strong className="text-slate-800 dark:text-slate-200">{s.statusVigencia}</strong>
                        {s.ultimaVerificacao ? ` · Verificada em ${formatDateBR(s.ultimaVerificacao)}` : ' · Nunca verificada'}
                        {s.responsavelVerificacao ? ` (${s.responsavelVerificacao})` : ''}
                      </p>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{s.titulo}</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        Vínculos: {usages.linkedVisas.length} visto(s) · {usages.linkedRules.length} regra(s) ·{' '}
                        {usages.activeCasesAffected.length} caso(s) ativo(s)
                        {(s.artigosEstruturados?.length ?? 0) > 0
                          ? ` · ${s.artigosEstruturados!.length} artigo(s) estruturado(s)`
                          : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleToggleFavorite(s)}
                        aria-label="Favoritar norma"
                        className={`p-1.5 rounded-lg border ${
                          isFav ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800/60 text-amber-600' : 'border-slate-300 dark:border-[#2C3F5E] text-slate-400'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                      {outdated && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309] mr-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Revisão &gt; {diasAlerta}d
                        </span>
                      )}
                      {s.statusVigencia !== 'Revogada' && (
                        <button
                          type="button"
                          onClick={() => void handleVerifySource(s)}
                          className="px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-900 dark:text-emerald-300"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                          Verificada
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setUsageSource(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        Onde é usada
                      </button>
                      {(s.historicoVersoes || []).length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setHistorySource(s);
                            setCompareHistIdx((s.historicoVersoes?.length || 1) - 1);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                        >
                          <History className="w-3.5 h-3.5" />
                          Histórico ({s.historicoVersoes?.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleVerifyNormaOnlineIa(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-slate-50 dark:bg-[#111C30] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2E47]"
                      >
                        <Globe className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                        Verificar Online (IA)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewSource(false);
                          setEditingSource(s);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238]"
                      >
                        Editar / IA
                      </button>
                      {role === 'admin' && (
                        <button
                          type="button"
                          onClick={() => requestDeleteLegalSource(s)}
                          aria-label={`Excluir norma ${s.titulo}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800/60 text-xs font-semibold text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Excluir
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-200">{s.resumoPortugues}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <strong>Entenda a Lei:</strong> {s.explicacaoCliente}
                  </p>
                  {s.notasInternasConsultor && (
                    <p className="text-[11px] text-slate-700 dark:text-slate-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded px-2.5 py-1">
                      <strong>Nota interna do consultor:</strong> {s.notasInternasConsultor}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
                    <div className="flex flex-wrap items-center gap-3">
                      {s.linkOficial && (
                        <a
                          href={s.linkOficial}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--color-primary)] dark:text-sky-400 font-semibold hover:underline"
                        >
                          Fonte oficial <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {s.arquivoPdfUrl && (
                        <a
                          href={s.arquivoPdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 font-semibold hover:underline"
                        >
                          PDF anexado <FileText className="w-3 h-3" />
                        </a>
                      )}
                      {s.linkOficial && (
                        <button
                          type="button"
                          disabled={checkingLiveLinks}
                          onClick={() => void handleCheckLiveSermigLinks([s])}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 disabled:opacity-50"
                        >
                          <Wifi className="w-3 h-3" />
                          Testar link
                        </button>
                      )}
                    </div>

                    {liveCheckMap[s.id] && (() => {
                      const live = liveCheckMap[s.id];
                      const tone =
                        live.status === 'online'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : live.status === 'redirect'
                            ? 'text-sky-700 dark:text-sky-400'
                            : live.status === 'degraded'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-[#C82333] dark:text-red-400';
                      const label =
                        live.status === 'online'
                          ? `Online (${live.latencyMs}ms)`
                          : live.status === 'redirect'
                            ? `Redirecionado (${live.latencyMs}ms)`
                            : live.status === 'degraded'
                              ? `WAF/Lento (HTTP ${live.httpStatus ?? 'timeout'})`
                              : live.status === 'invalid_url'
                                ? 'Link inválido'
                                : `Indisponível (HTTP ${live.httpStatus ?? 'erro'})`;
                      return (
                        <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
                          <span className={`font-semibold ${tone}`} title={live.detail}>
                            {label}
                            {live.pageTitle ? ` · ${live.pageTitle}` : ''}
                          </span>
                          {live.status === 'redirect' && live.resolvedUrl && live.resolvedUrl !== s.linkOficial && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await saveDocumentAudited(
                                    'legalSources',
                                    s.id,
                                    { ...s, linkOficial: live.resolvedUrl, ultimaVerificacao: toIsoDate(new Date()) },
                                    false,
                                    role,
                                    'atualizar_link_canonico_sermig',
                                  );
                                  setFeedback(`Link canônico atualizado para "${s.titulo}".`);
                                  await onRefreshPublic();
                                } catch (err) {
                                  setErrorMsg(err instanceof Error ? err.message : 'Falha ao atualizar URL canônica.');
                                }
                              }}
                              className="font-semibold text-[var(--color-primary)] dark:text-sky-400 hover:underline"
                            >
                              Usar link atualizado
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VISTOS & REQUISITOS SERMIG (Explorador Dinâmico) */}
      {tab === 'vistos' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => {
                setVisaInsideFilter('Todos');
                setVisaVerifyFilter('Todos');
              }}
              className="text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] hover:border-slate-300 rounded-xl p-3 transition-colors"
            >
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Subcategorias &amp; Fluxos</p>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">{visaStats.total}</p>
            </button>
            <button
              type="button"
              onClick={() => setVisaVerifyFilter(visaVerifyFilter === 'Verificado' ? 'Todos' : 'Verificado')}
              className={`text-left bg-white dark:bg-[#0D1422] border rounded-xl p-3 transition-colors ${
                visaVerifyFilter === 'Verificado'
                  ? 'border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/40'
                  : 'border-slate-200 dark:border-[#1E2E47] hover:border-slate-300'
              }`}
            >
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Verificadas SERMIG</p>
              <p className="text-lg font-bold text-[#1E7E34] dark:text-emerald-400 font-mono tabular-nums">
                {visaStats.verified}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setVisaInsideFilter(visaInsideFilter === 'Sim' ? 'Todos' : 'Sim')}
              className={`text-left bg-white dark:bg-[#0D1422] border rounded-xl p-3 transition-colors ${
                visaInsideFilter === 'Sim'
                  ? 'border-sky-400 bg-sky-50/40 dark:bg-sky-950/40'
                  : 'border-slate-200 dark:border-[#1E2E47] hover:border-slate-300'
              }`}
            >
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Permitem dentro do Chile</p>
              <p className="text-lg font-bold text-sky-700 dark:text-sky-400 font-mono tabular-nums">
                {visaStats.insideChile}
              </p>
            </button>
            <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Requisitos Documentais</p>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                {visaStats.totalRequirements}
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0F1629] border border-slate-200/90 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={visaSearch}
                onChange={(e) => setVisaSearch(e.target.value)}
                placeholder="Buscar subcategoria SERMIG, código ou documento exigido..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={visaInsideFilter}
                onChange={(e) => setVisaInsideFilter(e.target.value as typeof visaInsideFilter)}
                aria-label="Filtrar por solicitação dentro do Chile"
                className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <option value="Todos">Dentro do Chile: Todos</option>
                <option value="Sim">Permite dentro do Chile</option>
                <option value="Condicional">Condicional</option>
                <option value="Não">Somente do exterior</option>
              </select>

              <select
                value={visaVerifyFilter}
                onChange={(e) => setVisaVerifyFilter(e.target.value as typeof visaVerifyFilter)}
                aria-label="Filtrar por status de verificação SERMIG"
                className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <option value="Todos">Verificação: Todas</option>
                <option value="Verificado">Verificado</option>
                <option value="A verificar">A verificar</option>
              </select>

              <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums px-1">
                {filteredVisas.length} de {visaCategories.length} subcategoria(s)
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0F1629] border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full min-w-[900px] text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/60">
                  <th className="py-3 px-4 font-semibold w-10" />
                  <th className="py-3 px-4 font-semibold">Código</th>
                  <th className="py-3 px-4 font-semibold">Subcategoria SERMIG</th>
                  <th className="py-3 px-4 font-semibold">Dentro do Chile</th>
                  <th className="py-3 px-4 font-semibold">Requisitos</th>
                  <th className="py-3 px-4 font-semibold">Base Legal</th>
                  <th className="py-3 px-4 font-semibold">Ações &amp; Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {filteredVisas.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 px-4 text-center text-slate-500 dark:text-slate-400">
                      Nenhuma subcategoria SERMIG encontrada para os filtros aplicados.
                    </td>
                  </tr>
                ) : (
                  filteredVisas.map((v) => {
                    const reqs = visaRequirements
                      .filter((r) => r.visaCategoryId === v.id)
                      .sort((a, b) => a.ordemPrioridadeEmissao - b.ordemPrioridadeEmissao);
                    const isExpanded = expandedVisaId === v.id;
                    const linkedNorms = legalSources.filter(
                      (ls) =>
                        (v.legalSourceIds || []).includes(ls.id) ||
                        (v.codigo === '15' && ls.id.includes('mercosul')) ||
                        ls.id === 'leg_ley_21325' ||
                        ls.id === 'leg_dec_177_2022',
                    );
                    return (
                      <React.Fragment key={v.id}>
                        <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => setExpandedVisaId(isExpanded ? null : v.id)}
                              aria-label={isExpanded ? 'Recolher requisitos' : 'Expandir requisitos'}
                              aria-expanded={isExpanded}
                              className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400"
                            >
                              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                            </button>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                            {v.codigo}
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => setExpandedVisaId(isExpanded ? null : v.id)}
                              className="text-left group"
                            >
                              <p className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[var(--color-primary)] dark:group-hover:text-sky-400">
                                {v.nomePortugues}
                              </p>
                              <p className="text-slate-500 dark:text-slate-400">{v.nomeEspanhol}</p>
                            </button>
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {v.permiteDentroChile}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setExpandedVisaId(isExpanded ? null : v.id)}
                              className="font-semibold text-[var(--color-primary)] dark:text-sky-400 hover:underline"
                            >
                              {reqs.length} item(ns)
                            </button>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                setLegalDrawerData({
                                  title: `Base Legal — Cód. ${v.codigo} (${v.nomePortugues})`,
                                  sources: linkedNorms,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              Base Legal ({linkedNorms.length})
                            </button>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={savingVisaId === v.id}
                                onClick={async () => {
                                  setSavingVisaId(v.id);
                                  setErrorMsg(null);
                                  try {
                                    const nextStatus = v.statusVerificacao === 'Verificado' ? 'A verificar' : 'Verificado';
                                    await saveDocumentAudited(
                                      'visaCategories',
                                      v.id,
                                      {
                                        ...v,
                                        statusVerificacao: nextStatus,
                                        ultimaVerificacao: toIsoDate(new Date()),
                                      },
                                      false,
                                      role,
                                      'verificacao_visto',
                                    );
                                    setFeedback(`Subcategoria "${v.nomePortugues}" marcada como ${nextStatus}.`);
                                    await onRefreshPublic();
                                  } catch (err) {
                                    setErrorMsg(
                                      err instanceof Error
                                        ? err.message
                                        : 'Falha ao atualizar verificação da subcategoria SERMIG.',
                                    );
                                  } finally {
                                    setSavingVisaId(null);
                                  }
                                }}
                                className={`px-2.5 py-1 rounded border text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 ${
                                  v.statusVerificacao === 'Verificado'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-300'
                                    : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-300'
                                }`}
                              >
                                {savingVisaId === v.id ? 'Salvando...' : v.statusVerificacao}
                              </button>
                              {(role === 'admin' || role === 'consultor') && (
                                <>
                                  <button
                                    type="button"
                                    title="Editar subcategoria SERMIG"
                                    aria-label={`Editar subcategoria ${v.nomePortugues}`}
                                    onClick={() => {
                                      setIsNewVisa(false);
                                      setEditingVisa(v);
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold whitespace-nowrap shrink-0"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    title="Excluir subcategoria SERMIG"
                                    aria-label={`Excluir subcategoria ${v.nomePortugues}`}
                                    onClick={() =>
                                      setConfirmModal({
                                        title: 'Excluir subcategoria de visto',
                                        description: `Tem certeza que deseja excluir a subcategoria SERMIG Cód. ${v.codigo} — "${v.nomePortugues}"?`,
                                        details:
                                          reqs.length > 0
                                            ? [
                                                `${reqs.length} requisito(s) vinculado(s) também serão removidos.`,
                                                'A exclusão será registrada na subcoleção de auditoria.',
                                              ]
                                            : ['A exclusão será registrada na subcoleção de auditoria.'],
                                        confirmLabel: 'Excluir subcategoria',
                                        tone: 'danger',
                                        onConfirm: async () => {
                                          for (const reqItem of reqs) {
                                            await deleteDocumentAudited('visaRequirements', reqItem.id, role, reqItem);
                                          }
                                          await deleteDocumentAudited('visaCategories', v.id, role, v);
                                          if (expandedVisaId === v.id) setExpandedVisaId(null);
                                          setConfirmModal(null);
                                          setFeedback(`Subcategoria "${v.nomePortugues}" excluída com auditoria.`);
                                          await onRefreshPublic();
                                        },
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-200 dark:border-red-900/60 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold whitespace-nowrap shrink-0"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Excluir
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-slate-50/70 dark:bg-slate-900/40">
                            <td colSpan={7} className="px-6 py-4 space-y-3">
                              <div className="flex flex-wrap items-start justify-between gap-3 text-xs">
                                <div className="space-y-1 max-w-3xl">
                                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                                    Elegibilidade &amp; Regras SERMIG — Cód. {v.codigo}
                                  </p>
                                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                                    {v.descricao || 'Consulte os requisitos documentais e normas vinculadas abaixo.'}
                                  </p>
                                  <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                    Vigência: {v.vigenciaMeses}m · Trabalho: {v.permiteTrabalhar ? 'Permitido' : 'Não'} · Renda:{' '}
                                    {v.exigeRenda ? 'Exigida' : 'Não exigida'}
                                    {v.levaDefinitiva ? ` · Definitiva após ${v.mesesDefinitiva || 24}m` : ' · Sem definitiva direta'}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  {reqs.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => void handleCopyVisaChecklist(v, reqs)}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1422] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                                    >
                                      <Copy className="w-3.5 h-3.5" />
                                      Copiar Checklist
                                    </button>
                                  )}
                                  {(role === 'admin' || role === 'consultor') && (
                                    <button
                                      type="button"
                                      onClick={() => openNewRequirementModal(v)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold text-white whitespace-nowrap shrink-0"
                                      style={{ backgroundColor: 'var(--color-primary)' }}
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      Adicionar Requisito
                                    </button>
                                  )}
                                  {v.fonteUrl && (
                                    <a
                                      href={v.fonteUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 font-semibold text-[var(--color-primary)] dark:text-sky-400 hover:underline whitespace-nowrap px-1"
                                    >
                                      Página SERMIG <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                </div>
                              </div>

                              {reqs.length === 0 ? (
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  Nenhum requisito específico cadastrado para esta subcategoria. Clique em &ldquo;Adicionar Requisito&rdquo; ou sincronize a base oficial.
                                </p>
                              ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                  {reqs.map((r) => (
                                    <div
                                      key={r.id}
                                      className="rounded-lg border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0F1629] p-3 space-y-1"
                                    >
                                      <div className="flex flex-wrap items-start justify-between gap-2">
                                        <p className="font-semibold text-slate-900 dark:text-slate-100 min-w-0 break-words flex-1">
                                          <span className="font-mono text-[11px] text-slate-400 mr-1.5">
                                            #{r.ordemPrioridadeEmissao}
                                          </span>
                                          {r.nomeDocumento}
                                        </p>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                          <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-500 dark:text-slate-400">
                                            {r.obrigatorio ? 'Obrigatório' : 'Opcional'} · P{r.peso}
                                          </span>
                                          {(role === 'admin' || role === 'consultor') && (
                                            <>
                                              <button
                                                type="button"
                                                title="Editar requisito"
                                                aria-label={`Editar requisito ${r.nomeDocumento}`}
                                                onClick={() =>
                                                  setEditingRequirement({
                                                    req: r,
                                                    visaLabel: `Cód. ${v.codigo} — ${v.nomePortugues}`,
                                                    isNew: false,
                                                  })
                                                }
                                                className="p-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                              >
                                                <Pencil className="w-3 h-3" />
                                              </button>
                                              <button
                                                type="button"
                                                title="Excluir requisito"
                                                aria-label={`Excluir requisito ${r.nomeDocumento}`}
                                                onClick={() =>
                                                  setConfirmModal({
                                                    title: 'Excluir requisito documental',
                                                    description: `Tem certeza que deseja excluir o requisito "${r.nomeDocumento}" da subcategoria Cód. ${v.codigo}?`,
                                                    details: ['A exclusão será registrada na subcoleção de auditoria.'],
                                                    confirmLabel: 'Excluir requisito',
                                                    tone: 'danger',
                                                    onConfirm: async () => {
                                                      await deleteDocumentAudited('visaRequirements', r.id, role, r);
                                                      setConfirmModal(null);
                                                      setFeedback(`Requisito "${r.nomeDocumento}" excluído com auditoria.`);
                                                      await onRefreshPublic();
                                                    },
                                                  })
                                                }
                                                className="p-1 rounded border border-red-200 dark:border-red-900/60 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                              </button>
                                            </>
                                          )}
                                        </div>
                                      </div>
                                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {r.categoriaDoc} · {r.orgaoEmissor}
                                        {r.exigeApostila ? ' · Apostila CNJ' : ''}
                                        {r.exigeTraducao ? ' · Tradução oficial' : ''}
                                        {r.validadeDias ? ` · Validade ${r.validadeDias}d` : ''}
                                      </p>
                                      {r.descricao && (
                                        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                                          {r.descricao}
                                        </p>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}



      {/* Modal Criar / Atualizar Norma Completa */}
      {editingSource && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handlePublishNormaUpdate} className="bg-white dark:bg-[#0D1422] rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {isNewSource ? 'Cadastrar Nova Norma / Portal Oficial' : `Atualizar Norma: ${editingSource.titulo}`}
              </h2>
              <button type="button" onClick={() => setEditingSource(null)} className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2E47]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Título *</label>
                <input
                  required
                  value={editingSource.titulo}
                  onChange={(e) => setEditingSource({ ...editingSource, titulo: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Número / Ano</label>
                <input
                  value={editingSource.numeroAno}
                  onChange={(e) => setEditingSource({ ...editingSource, numeroAno: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Tipo</label>
                <select
                  value={editingSource.tipo}
                  onChange={(e) => setEditingSource({ ...editingSource, tipo: e.target.value as LegalSourceType })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100"
                >
                  <option value="Lei">Lei</option>
                  <option value="Decreto">Decreto</option>
                  <option value="Resolução">Resolução</option>
                  <option value="Circular">Circular</option>
                  <option value="Acordo Internacional">Acordo Internacional</option>
                  <option value="Portal Oficial">Portal Oficial</option>
                  <option value="Jurisprudência">Jurisprudência</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">País</label>
                <select
                  value={editingSource.pais}
                  onChange={(e) => setEditingSource({ ...editingSource, pais: e.target.value as LegalSource['pais'] })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100"
                >
                  <option value="Chile">Chile</option>
                  <option value="Brasil">Brasil</option>
                  <option value="Mercosul">Mercosul</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Status de Vigência</label>
                <select
                  value={editingSource.statusVigencia}
                  onChange={(e) => setEditingSource({ ...editingSource, statusVigencia: e.target.value as LegalSource['statusVigencia'] })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100"
                >
                  <option value="Vigente">Vigente</option>
                  <option value="A verificar">A verificar</option>
                  <option value="Alterada">Alterada</option>
                  <option value="Revogada">Revogada (nunca apagar)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Link Oficial (BCN / SERMIG / Planalto / CNJ)</label>
                <input
                  value={editingSource.linkOficial}
                  onChange={(e) => setEditingSource({ ...editingSource, linkOficial: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Órgão Emissor</label>
                <input
                  value={editingSource.orgaoEmissor}
                  onChange={(e) => setEditingSource({ ...editingSource, orgaoEmissor: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Artigos / Dispositivos-Chave</label>
                <input
                  value={editingSource.artigos || ''}
                  onChange={(e) => setEditingSource({ ...editingSource, artigos: e.target.value })}
                  placeholder="Ex.: Arts. 40, 43, 69, 70 nº 13 e 74"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Tags (separadas por vírgula)</label>
                <input
                  value={(editingSource.tags || []).join(', ')}
                  onChange={(e) =>
                    setEditingSource({
                      ...editingSource,
                      tags: e.target.value
                        .split(',')
                        .map((t) => t.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="sermig, mercosul, art 43"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Resumo Técnico em Português</label>
                <textarea
                  rows={2}
                  value={editingSource.resumoPortugues}
                  onChange={(e) => setEditingSource({ ...editingSource, resumoPortugues: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Explicação Simples para o Cliente (&ldquo;Entenda a Lei&rdquo;)</label>
                <textarea
                  rows={2}
                  value={editingSource.explicacaoCliente}
                  onChange={(e) => setEditingSource({ ...editingSource, explicacaoCliente: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Notas Internas do Consultor (nunca visíveis ao cliente)</label>
                <input
                  value={editingSource.notasInternasConsultor || ''}
                  onChange={(e) => setEditingSource({ ...editingSource, notasInternasConsultor: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-slate-900 dark:text-slate-100">Consulta Online SERMIG/BCN &amp; Comparação Assistida por IA</p>
                {!isNewSource && (
                  <button
                    type="button"
                    disabled={normaAiLoading}
                    onClick={() => void handleVerifyNormaOnlineIa()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
                    style={{ backgroundColor: 'var(--color-primary)' }}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    {normaAiLoading ? normaAiProgress || 'Consultando...' : 'Consultar SERMIG / BCN Online (IA)'}
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={normaNewText}
                onChange={(e) => setNormaNewText(e.target.value)}
                placeholder="Opcional: cole aqui o novo texto normativo ou resolução oficial para comparar com a versão atual..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422]"
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {normaAttachment ? `IA Anexo: ${normaAttachment.name}` : 'Anexar PDF/Img p/ IA'}
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleSelectNormaFile(f);
                    }}
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] cursor-pointer">
                  <FileText className="w-3.5 h-3.5" />
                  {editingSource.arquivoPdfUrl ? 'Substituir PDF salvo' : 'Salvar PDF no repositório'}
                  <input
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setErrorMsg(null);
                      try {
                        const up = await uploadFileToServer(f);
                        setEditingSource({ ...editingSource, arquivoPdfUrl: up.url });
                        setFeedback(`PDF "${f.name}" anexado à norma com sucesso.`);
                      } catch (err) {
                        setErrorMsg(err instanceof Error ? err.message : 'Não foi possível enviar o PDF da norma.');
                      }
                    }}
                  />
                </label>
                <button
                  type="button"
                  disabled={normaAiLoading || (!normaNewText.trim() && !normaAttachment && !editingSource.arquivoPdfUrl)}
                  onClick={() => void handleAnalyzeNormaIa(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  {normaAiLoading ? normaAiProgress || 'Comparando...' : 'Analisar Texto/Anexo com IA'}
                </button>
              </div>
              {normaAiError && (
                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs text-[#C82333] dark:text-red-400 font-medium flex flex-wrap items-center justify-between gap-2">
                  <span>{normaAiError}</span>
                  <button
                    type="button"
                    onClick={() => setNormaAiError(null)}
                    className="p-0.5 rounded hover:bg-red-100 dark:hover:bg-red-950/60"
                    aria-label="Fechar erro"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {normaAiDraft && (
                <div className="p-3 rounded-lg bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-bold ${
                          normaAiDraft.modoGratuitoLocal
                            ? 'text-sky-900 dark:text-sky-200'
                            : 'text-amber-900 dark:text-amber-300'
                        }`}
                      >
                        {normaAiDraft.modoGratuitoLocal
                          ? `Motor Local Gratuito · ${normaAiDraft.origemLabel || 'Assistente de Regras SERMIG/BCN'}`
                          : normaAiDraft.origemLabel || 'Rascunho gerado pela IA'}
                      </span>
                      {normaAiDraft.situacaoAtual && (
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                            normaAiDraft.possuiAtualizacao
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300'
                              : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300'
                          }`}
                        >
                          {normaAiDraft.situacaoAtual}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSource((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  artigos: normaAiDraft.artigosExtraidos || prev.artigos,
                                  resumoPortugues: normaAiDraft.resumoExecutivo || prev.resumoPortugues,
                                  explicacaoCliente: normaAiDraft.explicacaoCliente || prev.explicacaoCliente,
                                  statusVigencia: normaAiDraft.possuiAtualizacao ? 'Alterada' : 'Vigente',
                                }
                              : prev,
                          );
                        }}
                        className="px-2.5 py-1 rounded border border-emerald-300 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 font-semibold"
                      >
                        Aplicar nos campos
                      </button>
                      <button
                        type="button"
                        disabled={normaAiLoading}
                        onClick={() =>
                          normaNewText.trim() || normaAttachment || editingSource.arquivoPdfUrl
                            ? void handleAnalyzeNormaIa(true)
                            : void handleVerifyNormaOnlineIa(undefined, true)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] font-semibold disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" /> Reconsultar
                      </button>
                    </div>
                  </div>
                  <p><strong>Artigos / Dispositivos:</strong> {normaAiDraft.artigosExtraidos}</p>
                  <p><strong>Resumo sugerido:</strong> {normaAiDraft.resumoExecutivo}</p>
                  <p><strong>Entenda a Lei:</strong> {normaAiDraft.explicacaoCliente}</p>
                  {(normaAiDraft.impactosVistos || []).length > 0 && (
                    <p><strong>Impacto em vistos:</strong> {normaAiDraft.impactosVistos.join('; ')}</p>
                  )}
                  <p><strong>Divergências:</strong> {(normaAiDraft.divergencias || []).join('; ') || 'Nenhuma'}</p>
                  {(normaAiDraft.fontesOnline || []).length > 0 && (
                    <div className="pt-1 border-t border-slate-100 dark:border-[#1E2E47] space-y-1">
                      <p className="font-semibold text-slate-700 dark:text-slate-200">Fontes oficiais encontradas na busca:</p>
                      <div className="flex flex-wrap gap-2">
                        {normaAiDraft.fontesOnline!.map((f, idx) => (
                          <a
                            key={`${f.url}_${idx}`}
                            href={f.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-[#162238] text-[11px] text-[var(--color-primary)] hover:underline"
                          >
                            {f.titulo} <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setEditingSource(null)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1E7E34]">
                {isNewSource ? 'Cadastrar Norma' : 'Aprovar e Publicar Atualização'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal "Onde esta norma é usada" */}
      {usageSource && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#0D1422] rounded-xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2E47] pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Onde esta norma é usada</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{usageSource.titulo}</p>
              </div>
              <button type="button" onClick={() => setUsageSource(null)} className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2E47]">
                <X className="w-4 h-4" />
              </button>
            </div>
            {(() => {
              const u = computeUsagesForSource(usageSource);
              return (
                <div className="space-y-4 text-xs">
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-100 mb-1">Subcategorias SERMIG ({u.linkedVisas.length})</p>
                    {u.linkedVisas.length === 0 ? (
                      <p className="text-slate-500 dark:text-slate-400">Nenhuma subcategoria vinculada diretamente.</p>
                    ) : (
                      <ul className="list-disc list-inside text-slate-700 dark:text-slate-200 space-y-0.5">
                        {u.linkedVisas.map((v) => (
                          <li key={v.id}>Cód. {v.codigo} — {v.nomePortugues}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-100 mb-1">Regras do Diagnóstico ({u.linkedRules.length})</p>
                    {u.linkedRules.length === 0 ? (
                      <p className="text-slate-500 dark:text-slate-400">Nenhuma regra vinculada.</p>
                    ) : (
                      <ul className="list-disc list-inside text-slate-700 dark:text-slate-200 space-y-0.5">
                        {u.linkedRules.map((r) => (
                          <li key={r.id}>{r.codigo} — {r.nome}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-100 mb-1">Casos Ativos Afetados ({u.activeCasesAffected.length})</p>
                    {u.activeCasesAffected.length === 0 ? (
                      <p className="text-slate-500 dark:text-slate-400">Nenhum caso ativo impactado.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {u.activeCasesAffected.map((cs) => (
                          <div key={cs.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-800 dark:text-slate-100">{cs.titulo} (Etapa {cs.etapaPipeline})</span>
                            {onOpenCase && (
                              <button
                                type="button"
                                onClick={() => {
                                  setUsageSource(null);
                                  onOpenCase(cs.id);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] font-semibold"
                              >
                                <Eye className="w-3 h-3" /> Abrir Caso
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Modal Histórico + Comparação Lado a Lado + Restauração */}
      {historySource && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#0D1422] rounded-xl max-w-4xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2E47] pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Histórico e Comparação de Versões — {historySource.titulo}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Versão atual: {historySource.versao}</p>
              </div>
              <button type="button" onClick={() => setHistorySource(null)} className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2E47]">
                <X className="w-4 h-4" />
              </button>
            </div>
            {(historySource.historicoVersoes || []).length > 0 && (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap gap-2">
                  {historySource.historicoVersoes!.map((h, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCompareHistIdx(idx)}
                      className={`px-3 py-1.5 rounded-lg border font-semibold ${
                        compareHistIdx === idx ? 'border-[var(--color-primary)] bg-slate-900 text-white' : 'border-slate-300 dark:border-[#2C3F5E] text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      v{h.versao} ({formatDateBR(h.data)})
                    </button>
                  ))}
                </div>
                {(() => {
                  const sel = historySource.historicoVersoes![compareHistIdx];
                  if (!sel) return null;
                  return (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] space-y-2">
                          <p className="font-bold text-slate-700 dark:text-slate-200">Versão Anterior (v{sel.versao} · {formatDateBR(sel.data)})</p>
                          <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{sel.resumo}</p>
                        </div>
                        <div className="p-4 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 space-y-2">
                          <p className="font-bold text-emerald-900 dark:text-emerald-300">Versão Atual Publicada (v{historySource.versao})</p>
                          <p className="text-slate-800 dark:text-slate-100 whitespace-pre-wrap">{historySource.resumoPortugues}</p>
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => void handleRestoreNormaVersion(historySource, sel)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white"
                          style={{ backgroundColor: 'var(--color-primary)' }}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Restaurar v{sel.versao}
                        </button>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      )}



      <LegalBaseModal
        open={Boolean(legalDrawerData)}
        onClose={() => setLegalDrawerData(null)}
        title={legalDrawerData?.title}
        sources={legalDrawerData?.sources || []}
      />

      <VisaCategoryEditorModal
        visa={editingVisa}
        isNew={isNewVisa}
        legalSources={legalSources}
        saving={savingVisaModal}
        onSave={handleSaveVisaCategory}
        onClose={() => setEditingVisa(null)}
      />

      <VisaRequirementEditorModal
        requirement={editingRequirement?.req || null}
        visaLabel={editingRequirement?.visaLabel || ''}
        isNew={editingRequirement?.isNew ?? false}
        saving={savingReqModal}
        onSave={handleSaveVisaRequirement}
        onClose={() => setEditingRequirement(null)}
      />

      <ConfirmActionModal
        open={Boolean(confirmModal)}
        title={confirmModal?.title || 'Confirmar'}
        description={confirmModal?.description || ''}
        details={confirmModal?.details}
        confirmLabel={confirmModal?.confirmLabel}
        tone={confirmModal?.tone || 'danger'}
        onConfirm={async () => {
          if (confirmModal) await confirmModal.onConfirm();
        }}
        onClose={() => setConfirmModal(null)}
      />
    </div>
  );
};
