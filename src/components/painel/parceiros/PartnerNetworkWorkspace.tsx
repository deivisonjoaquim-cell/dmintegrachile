import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  Globe,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  EmpresaConfig,
  LegalSource,
  Partner,
  PartnerCategory,
  PartnerProposal,
  PartnerProposalStatus,
  PartnerTipo,
  UserProfile,
  UserRole,
} from '../../../types/domain';
import {
  callAiEndpoint,
  deletePartnerAndPublicAudited,
  deletePartnerProposalAudited,
  makeId,
  saveDocumentAudited,
  syncPartnerAndPublic,
  updatePartnerProposalStatusAudited,
} from '../../../services/firestoreService';
import { toIsoDate } from '../../../utils/formatters';
import {
  computePartnerNetworkMetrics,
  isPartnerPublishedPublicly,
  mapCategoryToPartnerTipo,
  matchesPartnerMacroGroup,
  PARTNER_TIPOS,
  resolvePartnerTipo,
  type PartnerMacroGroupId,
} from '../../../utils/partnerHelpers';
import {
  buildClientPartnerReferralMessage,
  buildEcosystemGapDraft,
  buildPartnerDraftFromProposal,
  buildPartnersCsv,
  computePartnerEcosystemCoverage,
  computeProposalPipelineCounts,
  evaluatePartnerCompleteness,
  filterAdminProposals,
  normalizePartnerProposalStatus,
  PARTNER_QUICK_TEMPLATES,
  sortAdminPartners,
  type PartnerAdminSortBy,
  type PartnerQuickTemplate,
} from '../../../utils/partnerAdminMetrics';
import {
  compactLegalSourcesForAi,
  compactProposalForAi,
  sanitizeClientAiError,
  type AiResponseMeta,
} from '../../../utils/aiClient';
import { ConfirmActionModal } from '../../ui/DesignSystem';
import { PartnerValidationMediaModal } from '../PartnerValidationMediaModal';
import { PartnerDirectoryTab } from './PartnerDirectoryTab';
import { PartnerProposalsTab } from './PartnerProposalsTab';
import { PartnerEcosystemTab } from './PartnerEcosystemTab';
import { PartnerDetailDrawer } from './PartnerDetailDrawer';
import { ProposalReviewModal } from './ProposalReviewModal';
import { PartnerFormModal } from './PartnerFormModal';

export type PartnerWorkspaceTab = 'diretorio' | 'propostas' | 'ecossistema';

export interface PartnerNetworkWorkspaceProps {
  role: UserRole;
  userProfile: UserProfile;
  empresa: EmpresaConfig;
  partners: Partner[];
  partnerProposals: PartnerProposal[];
  proposalsLiveSynced?: boolean;
  proposalsLastSyncedAt?: Date | null;
  legalSources: LegalSource[];
  requestedQuickCreatePartnerSeq?: number;
  onRefresh: () => Promise<void>;
  onRefreshPublic: () => Promise<void>;
}

export const PartnerNetworkWorkspace: React.FC<PartnerNetworkWorkspaceProps> = ({
  role,
  userProfile,
  empresa,
  partners,
  partnerProposals,
  proposalsLiveSynced = false,
  proposalsLastSyncedAt = null,
  legalSources,
  requestedQuickCreatePartnerSeq = 0,
  onRefresh,
  onRefreshPublic,
}) => {
  const [activeTab, setActiveTab] = useState<PartnerWorkspaceTab>('diretorio');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filtros do Diretório de Parceiros
  const [partnerSearch, setPartnerSearch] = useState('');
  const [partnerPaisFilter, setPartnerPaisFilter] = useState<'Todos' | 'Brasil' | 'Chile' | 'Ambos'>('Todos');
  const [partnerCatFilter, setPartnerCatFilter] = useState<string>('Todas');
  const [partnerTipoFilter, setPartnerTipoFilter] = useState<'Todos' | PartnerTipo>('Todos');
  const [partnerMacroFilter, setPartnerMacroFilter] = useState<'Todos' | PartnerMacroGroupId>('Todos');
  const [partnerVisibilityFilter, setPartnerVisibilityFilter] = useState<'Todos' | 'publicados' | 'ocultos'>('Todos');
  const [partnerSortBy, setPartnerSortBy] = useState<PartnerAdminSortBy>('avaliacao');
  const [partnerViewMode, setPartnerViewMode] = useState<'cards' | 'tabela'>('tabela');
  const [hideCommissions, setHideCommissions] = useState(false);
  const [partnerIncompleteOnly, setPartnerIncompleteOnly] = useState(false);
  const [selectedPartnerIds, setSelectedPartnerIds] = useState<string[]>([]);
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const [bulkTipoTarget, setBulkTipoTarget] = useState<PartnerTipo>('Recrutamento/RH');

  // Filtros de Propostas B2B
  const [proposalViewMode, setProposalViewMode] = useState<'lista' | 'kanban'>('lista');
  const [proposalSearch, setProposalSearch] = useState('');
  const [proposalStatusFilter, setProposalStatusFilter] = useState<'Todas' | PartnerProposal['status']>('Todas');
  const [proposalPaisFilter, setProposalPaisFilter] = useState<'Todos' | 'Brasil' | 'Chile' | 'Ambos'>('Todos');

  // Estados de Ação Individual
  const [quickTemplateOpen, setQuickTemplateOpen] = useState(false);
  const quickTemplateRef = useRef<HTMLDivElement | null>(null);
  const [copiedReferralId, setCopiedReferralId] = useState<string | null>(null);
  const [statusChangingPartnerId, setStatusChangingPartnerId] = useState<string | null>(null);
  const [ratingChangingPartnerId, setRatingChangingPartnerId] = useState<string | null>(null);
  const [togglingPartnerId, setTogglingPartnerId] = useState<string | null>(null);
  const [updatingProposalId, setUpdatingProposalId] = useState<string | null>(null);
  const [approvingPropId, setApprovingPropId] = useState<string | null>(null);
  const [aiPropLoadingId, setAiPropLoadingId] = useState<string | null>(null);
  const [aiPropProgress, setAiPropProgress] = useState<string | null>(null);
  const [savingProposalNotes, setSavingProposalNotes] = useState(false);

  // Modais & Drawer (mantendo apenas ID para Drawer/Triagem para refletir updates ao vivo)
  const [inspectingPartnerId, setInspectingPartnerId] = useState<string | null>(null);
  const [reviewingProposalId, setReviewingProposalId] = useState<string | null>(null);
  const [partnerModal, setPartnerModal] = useState<Partial<Partner> | null>(null);
  const [convertingProposal, setConvertingProposal] = useState<PartnerProposal | null>(null);
  const [savingPartner, setSavingPartner] = useState(false);
  const [validationMediaPartnerId, setValidationMediaPartnerId] = useState<string | null>(null);
  const [savingValidationMedia, setSavingValidationMedia] = useState(false);

  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    description: string;
    details?: string[];
    confirmLabel: string;
    tone?: 'danger' | 'warning' | 'primary';
    onConfirm: () => Promise<void>;
  } | null>(null);

  const canDeletePartners = role === 'admin' || role === 'consultor';

  useEffect(() => {
    if (!requestedQuickCreatePartnerSeq) return;
    setActiveTab('diretorio');
    setConvertingProposal(null);
    setPartnerModal({
      id: makeId('part'),
      nome: '',
      tipoPessoa: 'Pessoa Jurídica',
      categoria: 'Recrutamento / RH',
      tipoParceiro: 'Recrutamento/RH',
      pais: 'Chile',
      moedaNegociacao: 'BRL',
      recomendadoAosClientes: true,
      avaliacao: 5,
      statusHomologacao: 'Ativo/Indicado',
    });
  }, [requestedQuickCreatePartnerSeq]);

  useEffect(() => {
    const validIds = new Set(partners.map((p) => p.id));
    setSelectedPartnerIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [partners]);

  useEffect(() => {
    if (!quickTemplateOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (quickTemplateRef.current && !quickTemplateRef.current.contains(e.target as Node)) {
        setQuickTemplateOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickTemplateOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [quickTemplateOpen]);

  // Métricas derivadas
  const partnerMetrics = useMemo(
    () => computePartnerNetworkMetrics(partners, partnerProposals),
    [partners, partnerProposals],
  );

  const ecosystemCoverage = useMemo(
    () => computePartnerEcosystemCoverage(partners),
    [partners],
  );

  const proposalCounts = useMemo(
    () => computeProposalPipelineCounts(partnerProposals),
    [partnerProposals],
  );

  const avgPartnerCompleteness = useMemo(() => {
    if (partners.length === 0) return 0;
    const sum = partners.reduce((acc, p) => acc + evaluatePartnerCompleteness(p).scorePct, 0);
    return Math.round(sum / partners.length);
  }, [partners]);

  const incompletePartnersCount = useMemo(
    () => partners.filter((p) => evaluatePartnerCompleteness(p).scorePct < 80).length,
    [partners],
  );

  const activePillarsCount = useMemo(
    () => ecosystemCoverage.filter((c) => !c.hasGap).length,
    [ecosystemCoverage],
  );

  const partnerTipoCounts = useMemo(() => {
    const map = new Map<'Todos' | PartnerTipo, number>();
    map.set('Todos', partners.length);
    for (const tipo of PARTNER_TIPOS) {
      map.set(
        tipo,
        partners.filter((p) => resolvePartnerTipo(p) === tipo).length,
      );
    }
    return map;
  }, [partners]);

  const filteredPartners = useMemo(() => {
    const q = partnerSearch.trim().toLowerCase();
    const filtered = partners.filter((p) => {
      if (partnerPaisFilter !== 'Todos' && p.pais !== partnerPaisFilter) return false;
      if (partnerTipoFilter !== 'Todos' && resolvePartnerTipo(p) !== partnerTipoFilter) return false;
      if (partnerCatFilter !== 'Todas' && p.categoria !== partnerCatFilter) return false;
      if (partnerMacroFilter !== 'Todos' && !matchesPartnerMacroGroup(p.categoria, partnerMacroFilter)) return false;
      const published = isPartnerPublishedPublicly(p);
      if (partnerVisibilityFilter === 'publicados' && !published) return false;
      if (partnerVisibilityFilter === 'ocultos' && published) return false;
      if (partnerIncompleteOnly && evaluatePartnerCompleteness(p).scorePct >= 80) return false;
      if (!q) return true;
      const sealsText = Array.isArray(p.selosValidacao) ? p.selosValidacao.join(' ') : '';
      return `${p.nome} ${p.categoria} ${resolvePartnerTipo(p)} ${p.pais} ${p.cidadeRegiao} ${p.contato} ${p.email} ${p.tabelaValoresComissao} ${p.descricaoPublica} ${sealsText}`
        .toLowerCase()
        .includes(q);
    });
    return sortAdminPartners(filtered, partnerSortBy);
  }, [
    partners,
    partnerSearch,
    partnerPaisFilter,
    partnerTipoFilter,
    partnerCatFilter,
    partnerMacroFilter,
    partnerVisibilityFilter,
    partnerIncompleteOnly,
    partnerSortBy,
  ]);

  const filteredProposals = useMemo(
    () =>
      filterAdminProposals(partnerProposals, {
        search: proposalSearch,
        status: proposalStatusFilter,
        pais: proposalPaisFilter,
      }),
    [partnerProposals, proposalSearch, proposalStatusFilter, proposalPaisFilter],
  );

  const selectedPartners = useMemo(
    () => partners.filter((p) => selectedPartnerIds.includes(p.id)),
    [partners, selectedPartnerIds],
  );

  const allFilteredSelected =
    filteredPartners.length > 0 &&
    filteredPartners.every((p) => selectedPartnerIds.includes(p.id));

  const inspectingPartner = useMemo(
    () => (inspectingPartnerId ? partners.find((p) => p.id === inspectingPartnerId) || null : null),
    [partners, inspectingPartnerId],
  );

  const validationMediaPartner = useMemo(
    () => (validationMediaPartnerId ? partners.find((p) => p.id === validationMediaPartnerId) || null : null),
    [partners, validationMediaPartnerId],
  );

  const reviewingProposal = useMemo(
    () => (reviewingProposalId ? partnerProposals.find((p) => p.id === reviewingProposalId) || null : null),
    [partnerProposals, reviewingProposalId],
  );

  const linkedPartnerForReview = useMemo(() => {
    if (!reviewingProposal?.partnerIdVinculado) return null;
    return partners.find((p) => p.id === reviewingProposal.partnerIdVinculado) || null;
  }, [partners, reviewingProposal]);

  if (role === 'assistente') {
    return (
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl p-8 text-center text-sm text-slate-600 dark:text-slate-300">
        Acesso restrito a Administradores e Consultores.
      </div>
    );
  }

  // Helpers de Filtro e Criação
  const clearAllDirectoryFilters = () => {
    setPartnerSearch('');
    setPartnerPaisFilter('Todos');
    setPartnerCatFilter('Todas');
    setPartnerTipoFilter('Todos');
    setPartnerMacroFilter('Todos');
    setPartnerVisibilityFilter('Todos');
    setPartnerIncompleteOnly(false);
  };

  const openBlankPartnerModal = (overrides?: Partial<Partner>) => {
    setConvertingProposal(null);
    setPartnerModal({
      id: makeId('part'),
      nome: '',
      tipoPessoa: 'Pessoa Jurídica',
      categoria: 'Escritório de Advocacia',
      tipoParceiro: 'Jurídico',
      pais: 'Chile',
      moedaNegociacao: 'BRL',
      recomendadoAosClientes: true,
      avaliacao: 5,
      statusHomologacao: 'Ativo/Indicado',
      ...overrides,
    });
  };

  const handleCreateFromQuickTemplate = (tpl: PartnerQuickTemplate) => {
    setQuickTemplateOpen(false);
    setActiveTab('diretorio');
    setConvertingProposal(null);
    setPartnerModal({
      id: makeId('part'),
      nome: '',
      tipoPessoa: 'Pessoa Jurídica',
      categoria: tpl.categoria,
      tipoParceiro: tpl.tipoParceiro,
      pais: tpl.pais,
      cidadeRegiao: tpl.cidadeRegiao,
      moedaNegociacao: tpl.moedaNegociacao,
      descricaoPublica: tpl.descricaoPublica,
      condicoesParceria: tpl.condicoesParceria,
      selosValidacao: tpl.selosValidacao,
      recomendadoAosClientes: true,
      avaliacao: 5,
      statusHomologacao: 'Ativo/Indicado',
    });
  };

  const handleDuplicatePartner = (partner: Partner) => {
    setInspectingPartnerId(null);
    setConvertingProposal(null);
    setPartnerModal({
      ...partner,
      id: makeId('part'),
      nome: `${partner.nome} (Cópia)`,
      recomendadoAosClientes: false,
      statusHomologacao: 'Em Análise',
    });
    setActiveTab('diretorio');
  };

  // Seleção em lote
  const toggleSelectPartner = (partnerId: string) => {
    setSelectedPartnerIds((prev) =>
      prev.includes(partnerId) ? prev.filter((id) => id !== partnerId) : [...prev, partnerId],
    );
  };

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredPartners.map((p) => p.id));
      setSelectedPartnerIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const next = new Set(selectedPartnerIds);
      for (const p of filteredPartners) next.add(p.id);
      setSelectedPartnerIds(Array.from(next));
    }
  };

  // Ações de Parceiros
  const handleTogglePartnerPublic = async (partner: Partner) => {
    if (togglingPartnerId) return;
    setTogglingPartnerId(partner.id);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const currentlyPublished = isPartnerPublishedPublicly(partner);
      const updated: Partner = currentlyPublished
        ? { ...partner, statusHomologacao: 'Não Indicado/Suspenso', recomendadoAosClientes: false }
        : { ...partner, statusHomologacao: 'Ativo/Indicado', recomendadoAosClientes: true };
      await syncPartnerAndPublic(updated, false, role);
      setFeedback(
        currentlyPublished
          ? `Parceiro "${partner.nome}" desabilitado e removido da página pública (/parceiros).`
          : `Parceiro "${partner.nome}" aprovado e publicado imediatamente em /parceiros.`,
      );
      await Promise.all([onRefresh(), onRefreshPublic()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível alterar a visibilidade do parceiro.');
    } finally {
      setTogglingPartnerId(null);
    }
  };

  const handleQuickStatusChange = async (
    partner: Partner,
    nextStatus: Partner['statusHomologacao'],
  ) => {
    if (statusChangingPartnerId || partner.statusHomologacao === nextStatus) return;
    setStatusChangingPartnerId(partner.id);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const updated: Partner = {
        ...partner,
        statusHomologacao: nextStatus,
        recomendadoAosClientes:
          nextStatus === 'Ativo/Indicado' ? partner.recomendadoAosClientes : false,
      };
      await syncPartnerAndPublic(updated, false, role);
      setFeedback(
        nextStatus === 'Ativo/Indicado'
          ? `Status de "${partner.nome}" atualizado para Ativo/Indicado.`
          : `Status de "${partner.nome}" alterado para ${nextStatus} (oculto da vitrine pública).`,
      );
      await Promise.all([onRefresh(), onRefreshPublic()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível atualizar o status do parceiro.');
    } finally {
      setStatusChangingPartnerId(null);
    }
  };

  const handleQuickRatingChange = async (partner: Partner, nextRating: number) => {
    const normalized = Math.min(5, Math.max(1, Math.round(nextRating)));
    if (ratingChangingPartnerId || Number(partner.avaliacao || 5) === normalized) return;
    setRatingChangingPartnerId(partner.id);
    setErrorMsg(null);
    try {
      await syncPartnerAndPublic({ ...partner, avaliacao: normalized }, false, role);
      setFeedback(`Avaliação de "${partner.nome}" atualizada para ${normalized}.0/5.`);
      await Promise.all([onRefresh(), onRefreshPublic()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível atualizar a avaliação.');
    } finally {
      setRatingChangingPartnerId(null);
    }
  };

  const handleSaveValidationMedia = async (
    updated: Partner,
    options: { approveAndPublish?: boolean },
  ) => {
    setSavingValidationMedia(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await syncPartnerAndPublic(updated, false, role);
      setValidationMediaPartnerId(null);
      setFeedback(
        options.approveAndPublish
          ? `Selos, foto profissional e aprovação pública salvos para "${updated.nome}" (/parceiros atualizado).`
          : `Selos de validação e foto profissional de "${updated.nome}" atualizados com sucesso.`,
      );
      await Promise.all([onRefresh(), onRefreshPublic()]);
    } finally {
      setSavingValidationMedia(false);
    }
  };

  const handleBulkTogglePublic = async (approve: boolean) => {
    if (selectedPartners.length === 0 || bulkActionLoading) return;
    setBulkActionLoading(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      for (const p of selectedPartners) {
        const updated: Partner = approve
          ? { ...p, statusHomologacao: 'Ativo/Indicado', recomendadoAosClientes: true }
          : { ...p, statusHomologacao: 'Não Indicado/Suspenso', recomendadoAosClientes: false };
        await syncPartnerAndPublic(updated, false, role);
      }
      setFeedback(
        approve
          ? `${selectedPartners.length} parceiro(s) aprovado(s) e publicado(s) na vitrine /parceiros.`
          : `${selectedPartners.length} parceiro(s) desabilitado(s) e ocultado(s) de /parceiros.`,
      );
      setSelectedPartnerIds([]);
      await Promise.all([onRefresh(), onRefreshPublic()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao atualizar parceiros em lote.');
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleBulkChangeTipo = async (nextTipo: PartnerTipo) => {
    if (selectedPartners.length === 0 || bulkActionLoading) return;
    setBulkActionLoading(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      for (const p of selectedPartners) {
        await syncPartnerAndPublic({ ...p, tipoParceiro: nextTipo }, false, role);
      }
      setFeedback(`Tipo alterado para "${nextTipo}" em ${selectedPartners.length} parceiro(s).`);
      setSelectedPartnerIds([]);
      await Promise.all([onRefresh(), onRefreshPublic()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao alterar tipo dos parceiros selecionados.');
    } finally {
      setBulkActionLoading(false);
    }
  };

  const downloadCsv = (rows: Partner[], filename: string, message: string) => {
    const csv = `\uFEFF${buildPartnersCsv(rows)}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setFeedback(message);
  };

  const handleExportSelectedCsv = () => {
    if (selectedPartners.length === 0) return;
    downloadCsv(
      selectedPartners,
      `parceiros-selecionados-${toIsoDate(new Date())}.csv`,
      `Planilha CSV exportada com ${selectedPartners.length} parceiro(s) selecionado(s).`,
    );
  };

  const handleExportPartnersCsv = () => {
    const list = filteredPartners.length > 0 ? filteredPartners : partners;
    if (list.length === 0) {
      setErrorMsg('Nenhum parceiro na lista atual para exportar.');
      return;
    }
    downloadCsv(
      list,
      `parceiros-dm-integra-${toIsoDate(new Date())}.csv`,
      `Planilha CSV exportada com ${list.length} parceiro(s).`,
    );
  };

  const requestBulkDeletePartners = () => {
    if (selectedPartners.length === 0) return;
    const targets = [...selectedPartners];
    setConfirmModal({
      title: `Excluir ${targets.length} parceiro(s) selecionado(s)`,
      description:
        'Esta ação removerá definitivamente os parceiros selecionados do painel e da vitrine pública (/parceiros), com registro em trilha de auditoria.',
      details: targets.slice(0, 6).map((p) => `${p.nome} (${resolvePartnerTipo(p)} · ${p.pais})`),
      confirmLabel: `Excluir ${targets.length} parceiro(s)`,
      tone: 'danger',
      onConfirm: async () => {
        setBulkActionLoading(true);
        setErrorMsg(null);
        try {
          for (const target of targets) {
            await deletePartnerAndPublicAudited(target, role, partnerProposals);
          }
          setSelectedPartnerIds([]);
          if (inspectingPartnerId && targets.some((t) => t.id === inspectingPartnerId)) {
            setInspectingPartnerId(null);
          }
          setFeedback(`${targets.length} parceiro(s) excluído(s) do painel e da vitrine pública.`);
          await Promise.all([onRefresh(), onRefreshPublic()]);
        } finally {
          setBulkActionLoading(false);
        }
      },
    });
  };

  const requestDeletePartner = (partner: Partner) => {
    setConfirmModal({
      title: 'Excluir parceiro comercial',
      description: `Deseja excluir definitivamente o parceiro "${partner.nome}"? Se ele estiver visível na vitrine pública (/parceiros), também será removido de lá.`,
      details: [
        `Categoria: ${partner.categoria} · ${partner.pais}`,
        `Status: ${partner.statusHomologacao}`,
      ],
      confirmLabel: 'Excluir parceiro',
      tone: 'danger',
      onConfirm: async () => {
        setErrorMsg(null);
        await deletePartnerAndPublicAudited(partner, role, partnerProposals);
        if (partnerModal?.id === partner.id) setPartnerModal(null);
        if (inspectingPartnerId === partner.id) setInspectingPartnerId(null);
        setFeedback(`Parceiro "${partner.nome}" excluído com sucesso.`);
        await Promise.all([onRefresh(), onRefreshPublic()]);
      },
    });
  };

  const handleCopyReferralMessage = async (partner: Partner) => {
    const text = buildClientPartnerReferralMessage(partner, empresa.nome_empresa);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedReferralId(partner.id);
      setFeedback(
        `Texto de indicação de "${partner.nome}" copiado (com aviso de escopo exclusivo de Visto e RUT).`,
      );
      window.setTimeout(() => {
        setCopiedReferralId((prev) => (prev === partner.id ? null : prev));
      }, 2600);
    } catch {
      setErrorMsg('Não foi possível copiar o texto automaticamente.');
    }
  };

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerModal || savingPartner) return;
    setSavingPartner(true);
    setErrorMsg(null);
    try {
      const isNew = !partners.some((p) => p.id === partnerModal.id);
      const resolvedCategory = (partnerModal.categoria || 'Outro') as PartnerCategory;
      const full: Partner = {
        id: partnerModal.id || makeId('part'),
        nome: (partnerModal.nome || '').trim().slice(0, 200),
        tipoPessoa: partnerModal.tipoPessoa || 'Pessoa Jurídica',
        categoria: resolvedCategory,
        tipoParceiro: partnerModal.tipoParceiro || mapCategoryToPartnerTipo(resolvedCategory),
        pais: (partnerModal.pais || 'Chile') as Partner['pais'],
        cidadeRegiao: (partnerModal.cidadeRegiao || '').trim(),
        contato: (partnerModal.contato || '').trim(),
        whatsapp: (partnerModal.whatsapp || '').trim().slice(0, 40),
        email: (partnerModal.email || '').trim(),
        siteInstagram: (partnerModal.siteInstagram || '').trim(),
        logoUrl: (partnerModal.logoUrl || '').trim().slice(0, 800000),
        fotoProfissionalUrl: (partnerModal.fotoProfissionalUrl || '').trim().slice(0, 800000),
        selosValidacao: Array.isArray(partnerModal.selosValidacao)
          ? partnerModal.selosValidacao.slice(0, 8)
          : [],
        moedaNegociacao: partnerModal.moedaNegociacao || 'BRL',
        tabelaValoresComissao: (partnerModal.tabelaValoresComissao || '').slice(0, 2000),
        condicoesParceria: (partnerModal.condicoesParceria || '').slice(0, 2000),
        recomendadoAosClientes: Boolean(partnerModal.recomendadoAosClientes),
        avaliacao: Math.min(5, Math.max(1, Number(partnerModal.avaliacao || 5))),
        statusHomologacao: partnerModal.statusHomologacao || 'Ativo/Indicado',
        descricaoPublica: (partnerModal.descricaoPublica || '').slice(0, 1000),
        observacoes: (partnerModal.observacoes || '').slice(0, 3000),
      };
      await syncPartnerAndPublic(full, isNew, role);

      if (convertingProposal) {
        await updatePartnerProposalStatusAudited(convertingProposal, 'Aprovado', role, {
          actorName: userProfile.nome || userProfile.email,
          partnerIdVinculado: full.id,
        });
      }

      const publishedNow = isPartnerPublishedPublicly(full);
      setFeedback(
        convertingProposal
          ? `Proposta convertida e parceiro "${full.nome}" ${publishedNow ? 'publicado em /parceiros' : 'salvo na rede'}.`
          : publishedNow
            ? `Parceiro "${full.nome}" salvo e publicado em /parceiros.`
            : `Parceiro "${full.nome}" salvo e ocultado da vitrine pública.`,
      );
      setPartnerModal(null);
      setConvertingProposal(null);
      await Promise.all([onRefresh(), onRefreshPublic()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível salvar os dados do parceiro.');
    } finally {
      setSavingPartner(false);
    }
  };

  // Ações de Propostas B2B (Fluxo de Aprovação em Tempo Real no Firestore)
  const handleChangeProposalStatus = async (
    prop: PartnerProposal,
    nextStatus: PartnerProposalStatus,
    options?: { motivoArquivamento?: string },
  ) => {
    const currentStatus = normalizePartnerProposalStatus(prop.status);
    if (currentStatus === nextStatus) return;
    if (updatingProposalId || approvingPropId) return;

    if (nextStatus === 'Aprovado') {
      const hasActiveLinkedPartner = Boolean(
        prop.partnerIdVinculado && partners.some((p) => p.id === prop.partnerIdVinculado),
      );
      if (!hasActiveLinkedPartner) {
        await handleApproveProposalImmediate(prop);
        return;
      }
    }

    setUpdatingProposalId(prop.id);
    setErrorMsg(null);
    try {
      await updatePartnerProposalStatusAudited(prop, nextStatus, role, {
        actorName: userProfile.nome || userProfile.email,
        motivoArquivamento: options?.motivoArquivamento,
      });
      setFeedback(`Status de "${prop.nome_empresa}" atualizado para ${nextStatus} em tempo real.`);
      if (!proposalsLiveSynced) {
        await onRefresh();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível atualizar o status da proposta.');
    } finally {
      setUpdatingProposalId(null);
    }
  };

  const handleSaveProposalNotes = async (
    prop: PartnerProposal,
    notes: string,
    decision: string,
  ) => {
    if (savingProposalNotes) return;
    setSavingProposalNotes(true);
    setErrorMsg(null);
    try {
      await saveDocumentAudited(
        'partnerProposals',
        prop.id,
        {
          ...prop,
          observacoesInternas: notes.trim().slice(0, 2000),
          decisaoConsultor: decision.trim().slice(0, 500),
          updatedAt: new Date().toISOString(),
        },
        false,
        role,
        'atualizar_notas_proposta',
      );
      setFeedback(`Notas internas e síntese de "${prop.nome_empresa}" salvas.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível salvar as notas da proposta.');
    } finally {
      setSavingProposalNotes(false);
    }
  };

  const handleAnalyzeProposalIa = async (prop: PartnerProposal, forceRefresh = false) => {
    if (aiPropLoadingId) return;
    setAiPropLoadingId(prop.id);
    setAiPropProgress('Avaliando proposta...');
    setErrorMsg(null);
    try {
      const res = await callAiEndpoint<
        AiResponseMeta & {
          nota: number;
          riscos: string[];
          baseAplicada: string;
          sugestaoDecisao: string;
          textoIndicacao: string;
        }
      >(
        '/api/ai/proposta',
        {
          proposal: compactProposalForAi(prop as unknown as Record<string, unknown>),
          legalSources: compactLegalSourcesForAi(legalSources),
        },
        {
          onProgress: (msg) => setAiPropProgress(msg),
          bypassCache: forceRefresh,
        },
      );
      const prefixo =
        res.fallback || res.origem === 'regras'
          ? `[${res.origemLabel || 'Assistente de Regras SERMIG/BCN'}]\n`
          : '';
      const parecer = `${prefixo}Nota ${res.nota}/100 · Sugestão: ${res.sugestaoDecisao}\nBase: ${res.baseAplicada}\nRiscos: ${(res.riscos || []).join('; ')}`;
      const currentNormalizedStatus = normalizePartnerProposalStatus(prop.status);
      const nextStatusAfterAi: PartnerProposalStatus =
        currentNormalizedStatus === 'Pendente' ? 'Em Análise' : currentNormalizedStatus;
      const nowIso = new Date().toISOString();
      await saveDocumentAudited(
        'partnerProposals',
        prop.id,
        {
          ...prop,
          status: nextStatusAfterAi,
          statusUpdatedAt: nextStatusAfterAi !== currentNormalizedStatus ? nowIso : prop.statusUpdatedAt,
          statusUpdatedBy:
            nextStatusAfterAi !== currentNormalizedStatus
              ? userProfile.nome || userProfile.email
              : prop.statusUpdatedBy,
          parecerIa: parecer,
          textoIndicacao: res.textoIndicacao,
          updatedAt: nowIso,
        },
        false,
        role,
        'parecer_ia_proposta',
      );
      setFeedback(
        res.fallback || res.origem === 'regras'
          ? `${res.origemLabel || 'Assistente de Regras SERMIG/BCN'}. ${res.mensagemUsuario || ''}`
          : `Parecer gerado pela IA para "${prop.nome_empresa}". Revise antes de aprovar.`,
      );
      if (!proposalsLiveSynced) {
        await onRefresh();
      }
    } catch (err) {
      setErrorMsg(sanitizeClientAiError(err));
    } finally {
      setAiPropLoadingId(null);
      setAiPropProgress(null);
    }
  };

  const handleApproveProposalImmediate = async (prop: PartnerProposal) => {
    if (approvingPropId) return;
    setApprovingPropId(prop.id);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const existingLinked = prop.partnerIdVinculado
        ? partners.find((p) => p.id === prop.partnerIdVinculado)
        : undefined;
      let linkedPartnerId = existingLinked?.id;
      let approvedName = existingLinked?.nome || prop.nome_empresa;

      if (!linkedPartnerId) {
        const partnerId = makeId('part');
        const newPartner = buildPartnerDraftFromProposal(prop, partnerId);
        await syncPartnerAndPublic(newPartner, true, role);
        linkedPartnerId = partnerId;
        approvedName = newPartner.nome;
      }

      await updatePartnerProposalStatusAudited(prop, 'Aprovado', role, {
        actorName: userProfile.nome || userProfile.email,
        partnerIdVinculado: linkedPartnerId,
      });
      setFeedback(`Parceiro "${approvedName}" aprovado e sincronizado em tempo real.`);
      await Promise.all([
        proposalsLiveSynced ? Promise.resolve() : onRefresh(),
        onRefreshPublic(),
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível aprovar e converter a proposta em parceiro.');
    } finally {
      setApprovingPropId(null);
    }
  };

  const handleConvertAndEditProposal = (prop: PartnerProposal) => {
    const draft = buildPartnerDraftFromProposal(prop, makeId('part'));
    setReviewingProposalId(null);
    setConvertingProposal(prop);
    setPartnerModal(draft);
    setActiveTab('diretorio');
  };

  const handleArchiveProposal = async (prop: PartnerProposal, motivo?: string) => {
    await handleChangeProposalStatus(prop, 'Arquivado', { motivoArquivamento: motivo });
  };

  const requestDeleteProposal = (prop: PartnerProposal) => {
    setConfirmModal({
      title: 'Excluir proposta de parceria',
      description: `Confirma a exclusão permanente da proposta enviada por "${prop.nome_empresa}" (${prop.responsavel})? Esta ação será registrada em auditoria.`,
      details: [
        `Categoria: ${prop.categoria} · ${prop.pais}`,
        `Status atual: ${prop.status}`,
      ],
      confirmLabel: 'Excluir proposta',
      tone: 'danger',
      onConfirm: async () => {
        setErrorMsg(null);
        await deletePartnerProposalAudited(prop, role);
        if (reviewingProposalId === prop.id) setReviewingProposalId(null);
        setFeedback(`Proposta de "${prop.nome_empresa}" excluída.`);
        await onRefresh();
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Header Executivo */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Rede de Parceiros &amp; Propostas
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Curadoria de parceiros independentes, cobertura por ecossistema, triagem B2B e comissões isoladas da vitrine
          </p>
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 shrink-0">
          <a
            href="#/parceiros"
            title="Abrir Vitrine Pública de Parceiros"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B] whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
            Vitrine
          </a>
          <a
            href="#/seja-parceiro"
            title="Abrir Página B2B de Candidatura"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B] whitespace-nowrap"
          >
            Página B2B
          </a>
          <button
            type="button"
            onClick={handleExportPartnersCsv}
            title="Exportar parceiros filtrados em CSV"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>

          <div ref={quickTemplateRef} className="relative">
            <button
              type="button"
              aria-expanded={quickTemplateOpen}
              onClick={() => setQuickTemplateOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B] whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C9A86A]" />
              Modelos
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {quickTemplateOpen && (
              <div className="absolute right-0 mt-1.5 w-72 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D1422] shadow-xl z-30 p-1.5 space-y-1">
                <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Pré-preencher ficha por perfil
                </p>
                {PARTNER_QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleCreateFromQuickTemplate(tpl)}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-[#16233B] transition-colors"
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">{tpl.label}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {tpl.categoria} · {tpl.pais} · {tpl.moedaNegociacao}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveTab('diretorio');
              openBlankPartnerModal();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            Novo Parceiro
          </button>
        </div>
      </div>

      {/* KPI Strip Executivo (4 cards interativos) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('diretorio');
            setPartnerVisibilityFilter('publicados');
            setPartnerIncompleteOnly(false);
          }}
          className={`text-left bg-white dark:bg-[#0D1422] border rounded-xl p-4 transition-colors ${
            activeTab === 'diretorio' && partnerVisibilityFilter === 'publicados'
              ? 'border-[#146B43] dark:border-emerald-500'
              : 'border-slate-200 dark:border-[#1E293B] hover:border-[#0F3D91] dark:hover:border-[#60A5FA]'
          }`}
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Publicados na Vitrine</p>
          <p className="text-2xl font-bold text-[#146B43] dark:text-emerald-400 font-mono tabular-nums mt-1">
            {partnerMetrics.publishedCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {partnerMetrics.hiddenCount} oculto(s) · {partnerMetrics.totalPartners} no total
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('propostas');
            setProposalStatusFilter(proposalCounts.Pendente > 0 ? 'Pendente' : 'Todas');
          }}
          className={`text-left bg-white dark:bg-[#0D1422] border rounded-xl p-4 transition-colors ${
            activeTab === 'propostas'
              ? 'border-[#0F3D91] dark:border-[#60A5FA]'
              : 'border-slate-200 dark:border-[#1E293B] hover:border-[#0F3D91] dark:hover:border-[#60A5FA]'
          }`}
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Propostas em Aberto</p>
          <p className="text-2xl font-bold text-[#0F3D91] dark:text-[#60A5FA] font-mono tabular-nums mt-1">
            {proposalCounts.openCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {proposalCounts.Pendente} pendente(s) · {proposalCounts['Em Análise']} em análise
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ecossistema')}
          className={`text-left bg-white dark:bg-[#0D1422] border rounded-xl p-4 transition-colors ${
            activeTab === 'ecossistema'
              ? 'border-[#8C6D14] dark:border-[#E5C77B]'
              : 'border-slate-200 dark:border-[#1E293B] hover:border-[#0F3D91] dark:hover:border-[#60A5FA]'
          }`}
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Cobertura do Ecossistema</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums mt-1">
            {activePillarsCount}/{ecosystemCoverage.length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {ecosystemCoverage.length - activePillarsCount === 0
              ? 'Todos os pilares ativos'
              : `${ecosystemCoverage.length - activePillarsCount} lacuna(s) sem vitrine`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('diretorio');
            setPartnerVisibilityFilter('Todos');
            setPartnerIncompleteOnly(incompletePartnersCount > 0);
          }}
          className={`text-left bg-white dark:bg-[#0D1422] border rounded-xl p-4 transition-colors ${
            activeTab === 'diretorio' && partnerIncompleteOnly
              ? 'border-amber-500'
              : 'border-slate-200 dark:border-[#1E293B] hover:border-[#0F3D91] dark:hover:border-[#60A5FA]'
          }`}
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Qualidade &amp; Completude</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums mt-1">
            {avgPartnerCompleteness}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {incompletePartnersCount > 0
              ? `${incompletePartnersCount} ficha(s) < 80%`
              : 'Fichas padronizadas'}
          </p>
        </button>
      </div>

      {/* Navegação por Abas */}
      <div
        role="tablist"
        aria-label="Seções da Rede de Parceiros"
        className="flex items-center gap-1 border-b border-slate-200 dark:border-[#1E293B] overflow-x-auto"
      >
        {(
          [
            {
              id: 'diretorio' as const,
              label: `Diretório de Parceiros (${partners.length})`,
            },
            {
              id: 'propostas' as const,
              label:
                proposalCounts.openCount > 0
                  ? `Propostas B2B (${partnerProposals.length} · ${proposalCounts.openCount} abertas)`
                  : `Propostas B2B (${partnerProposals.length})`,
            },
            {
              id: 'ecossistema' as const,
              label: `Cobertura & Lacunas (${activePillarsCount}/${ecosystemCoverage.length})`,
            },
          ]
        ).map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(item.id)}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors tabular-nums ${
                active
                  ? 'border-[var(--color-primary)] text-[var(--color-primary)] dark:text-[#60A5FA] dark:border-[#60A5FA]'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Avisos de Operação */}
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

      {/* Conteúdo das Abas */}
      {activeTab === 'diretorio' && (
        <PartnerDirectoryTab
          partners={partners}
          filteredPartners={filteredPartners}
          partnerTipoCounts={partnerTipoCounts}
          incompletePartnersCount={incompletePartnersCount}
          selectedPartnerIds={selectedPartnerIds}
          allFilteredSelected={allFilteredSelected}
          partnerSearch={partnerSearch}
          partnerPaisFilter={partnerPaisFilter}
          partnerCatFilter={partnerCatFilter}
          partnerTipoFilter={partnerTipoFilter}
          partnerMacroFilter={partnerMacroFilter}
          partnerVisibilityFilter={partnerVisibilityFilter}
          partnerSortBy={partnerSortBy}
          partnerViewMode={partnerViewMode}
          hideCommissions={hideCommissions}
          partnerIncompleteOnly={partnerIncompleteOnly}
          canDeletePartners={canDeletePartners}
          bulkActionLoading={bulkActionLoading}
          bulkTipoTarget={bulkTipoTarget}
          togglingPartnerId={togglingPartnerId}
          copiedReferralId={copiedReferralId}
          onSearchChange={setPartnerSearch}
          onPaisFilterChange={setPartnerPaisFilter}
          onCatFilterChange={setPartnerCatFilter}
          onTipoFilterChange={setPartnerTipoFilter}
          onClearMacroFilter={() => setPartnerMacroFilter('Todos')}
          onVisibilityFilterChange={setPartnerVisibilityFilter}
          onSortByChange={setPartnerSortBy}
          onViewModeChange={setPartnerViewMode}
          onToggleHideCommissions={() => setHideCommissions((v) => !v)}
          onToggleIncompleteOnly={() => setPartnerIncompleteOnly((v) => !v)}
          onClearAllFilters={clearAllDirectoryFilters}
          onToggleSelectPartner={toggleSelectPartner}
          onToggleSelectAllFiltered={toggleSelectAllFiltered}
          onClearSelection={() => setSelectedPartnerIds([])}
          onBulkTogglePublic={(approve) => void handleBulkTogglePublic(approve)}
          onBulkTipoTargetChange={setBulkTipoTarget}
          onBulkChangeTipo={(tipo) => void handleBulkChangeTipo(tipo)}
          onExportSelectedCsv={handleExportSelectedCsv}
          onBulkDelete={requestBulkDeletePartners}
          onTogglePartnerPublic={(p) => void handleTogglePartnerPublic(p)}
          onInspectPartner={(p) => setInspectingPartnerId(p.id)}
          onEditPartner={(p) => {
            setConvertingProposal(null);
            setPartnerModal({ ...p, tipoParceiro: resolvePartnerTipo(p) });
          }}
          onDuplicatePartner={handleDuplicatePartner}
          onOpenValidationMedia={(p) => setValidationMediaPartnerId(p.id)}
          onCopyReferral={(p) => void handleCopyReferralMessage(p)}
          onDeletePartner={requestDeletePartner}
          onCreateHrPartner={() =>
            openBlankPartnerModal({
              categoria: 'Recrutamento / RH',
              tipoParceiro: 'Recrutamento/RH',
            })
          }
        />
      )}

      {activeTab === 'propostas' && (
        <PartnerProposalsTab
          role={role}
          totalCount={partnerProposals.length}
          filteredProposals={filteredProposals}
          pipelineCounts={proposalCounts}
          liveSynced={proposalsLiveSynced}
          lastSyncedAt={proposalsLastSyncedAt}
          viewMode={proposalViewMode}
          search={proposalSearch}
          statusFilter={proposalStatusFilter}
          paisFilter={proposalPaisFilter}
          aiPropLoadingId={aiPropLoadingId}
          aiPropProgress={aiPropProgress}
          approvingPropId={approvingPropId}
          updatingProposalId={updatingProposalId}
          onViewModeChange={setProposalViewMode}
          onSearchChange={setProposalSearch}
          onStatusFilterChange={setProposalStatusFilter}
          onPaisFilterChange={setProposalPaisFilter}
          onClearFilters={() => {
            setProposalSearch('');
            setProposalStatusFilter('Todas');
            setProposalPaisFilter('Todos');
          }}
          onInspectProposal={(prop) => setReviewingProposalId(prop.id)}
          onChangeStatus={(prop, nextStatus) => void handleChangeProposalStatus(prop, nextStatus)}
          onAnalyzeAi={(prop) => void handleAnalyzeProposalIa(prop, Boolean(prop.parecerIa))}
          onApproveImmediate={(prop) => void handleApproveProposalImmediate(prop)}
          onConvertAndEdit={handleConvertAndEditProposal}
          onArchive={(prop) => void handleArchiveProposal(prop)}
          onDelete={requestDeleteProposal}
        />
      )}

      {activeTab === 'ecossistema' && (
        <PartnerEcosystemTab
          partners={partners}
          metrics={partnerMetrics}
          coverage={ecosystemCoverage}
          onFilterDirectoryByPillar={(groupId) => {
            clearAllDirectoryFilters();
            setPartnerMacroFilter(groupId);
            setActiveTab('diretorio');
          }}
          onCreateForGap={(groupId) => {
            setActiveTab('diretorio');
            openBlankPartnerModal(buildEcosystemGapDraft(groupId, makeId('part')));
          }}
          onEditPartner={(p) => {
            setConvertingProposal(null);
            setPartnerModal({ ...p, tipoParceiro: resolvePartnerTipo(p) });
          }}
          onOpenValidationMedia={(p) => setValidationMediaPartnerId(p.id)}
        />
      )}

      {/* Drawer de Inspeção Rápida do Parceiro */}
      {inspectingPartner && (
        <PartnerDetailDrawer
          partner={inspectingPartner}
          hideCommissions={hideCommissions}
          canDelete={canDeletePartners}
          togglingPublic={togglingPartnerId === inspectingPartner.id}
          updatingStatus={statusChangingPartnerId === inspectingPartner.id}
          updatingRating={ratingChangingPartnerId === inspectingPartner.id}
          copiedReferral={copiedReferralId === inspectingPartner.id}
          onClose={() => setInspectingPartnerId(null)}
          onTogglePublic={(p) => void handleTogglePartnerPublic(p)}
          onQuickStatusChange={(p, status) => void handleQuickStatusChange(p, status)}
          onQuickRatingChange={(p, rating) => void handleQuickRatingChange(p, rating)}
          onEdit={(p) => {
            setInspectingPartnerId(null);
            setConvertingProposal(null);
            setPartnerModal({ ...p, tipoParceiro: resolvePartnerTipo(p) });
          }}
          onDuplicate={handleDuplicatePartner}
          onOpenValidationMedia={(p) => setValidationMediaPartnerId(p.id)}
          onCopyReferral={(p) => void handleCopyReferralMessage(p)}
          onDelete={requestDeletePartner}
        />
      )}

      {/* Modal de Triagem B2B de Proposta */}
      {reviewingProposal && (
        <ProposalReviewModal
          proposal={reviewingProposal}
          role={role}
          linkedPartner={linkedPartnerForReview}
          liveSynced={proposalsLiveSynced}
          analyzingAi={aiPropLoadingId === reviewingProposal.id}
          aiProgress={aiPropProgress}
          updatingStatus={updatingProposalId === reviewingProposal.id}
          approving={approvingPropId !== null}
          savingNotes={savingProposalNotes}
          onClose={() => setReviewingProposalId(null)}
          onChangeStatus={(p, nextStatus) => void handleChangeProposalStatus(p, nextStatus)}
          onAnalyzeAi={(p) => void handleAnalyzeProposalIa(p, Boolean(p.parecerIa))}
          onSaveNotes={handleSaveProposalNotes}
          onApproveImmediate={(p) => void handleApproveProposalImmediate(p)}
          onConvertAndEdit={handleConvertAndEditProposal}
          onArchive={(p) => void handleArchiveProposal(p)}
          onDelete={requestDeleteProposal}
          onInspectLinkedPartner={(partner) => {
            setActiveTab('diretorio');
            setInspectingPartnerId(partner.id);
          }}
        />
      )}

      {/* Modal de Cadastro / Edição / Conversão de Parceiro */}
      {partnerModal && (
        <PartnerFormModal
          partner={partnerModal}
          isExisting={partners.some((p) => p.id === partnerModal.id)}
          sourceProposal={convertingProposal}
          role={role}
          actorEmail={userProfile.email}
          canDelete={canDeletePartners}
          saving={savingPartner}
          onChange={setPartnerModal}
          onClose={() => {
            setPartnerModal(null);
            setConvertingProposal(null);
          }}
          onSubmit={handleSavePartner}
          onRequestDelete={requestDeletePartner}
        />
      )}

      {/* Modal de Selos e Foto Profissional */}
      {validationMediaPartner && (
        <PartnerValidationMediaModal
          partner={validationMediaPartner}
          role={role}
          actorEmail={userProfile.email}
          saving={savingValidationMedia}
          onClose={() => setValidationMediaPartnerId(null)}
          onSave={handleSaveValidationMedia}
        />
      )}

      {/* Confirmação Segura de Exclusão / Recusa */}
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
