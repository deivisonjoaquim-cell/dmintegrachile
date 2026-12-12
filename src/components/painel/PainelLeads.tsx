import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRightCircle,
  BarChart3,
  BellPlus,
  Download,
  Edit3,
  Eye,
  GitMerge,
  MessageCircle,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { DiagnosticReportView, type AiDiagnosticDraft } from '../DiagnosticReportView';
import { LegalBaseModal } from '../LegalBaseModal';
import { ConfirmActionModal } from '../ui/DesignSystem';
import { FUNIL_STAGES, PainelLeadsKanban } from './PainelLeadsKanban';
import { buildUpdatedLeadFromPatch, type LeadQuickEditPatch } from '../../utils/leadKanban';
import {
  callAiEndpoint,
  convertLeadToClientAndCaseEnhanced,
  deleteDocumentAudited,
  recalculateLeadsWithRules,
  saveDocumentAudited,
  syncDiagnosticFollowUpTasks,
} from '../../services/firestoreService';
import type {
  Client,
  DiagnosticAnswers,
  DiagnosticRuleVersion,
  EmpresaConfig,
  Lead,
  LegalSource,
  MessageTemplate,
  PaidConsultancyModality,
  Task,
  UserProfile,
  UserRole,
  VisaCategory,
  VisaRequirement,
} from '../../types/domain';
import { CONSULTANCY_PLANS } from '../../utils/portalAccess';
import { computeDiagnosticIntelligence } from '../../utils/diagnosticAnalytics';
import { compareWhatIfScenarios, runDiagnosticEngine } from '../../utils/diagnosticEngine';
import {
  applyTemplateVariables,
  buildWhatsAppUrl,
  exportToCSV,
  formatDateBR,
  openExternalSafe,
} from '../../utils/formatters';
import {
  compactLegalSourcesForAi,
  loadAiDraftCache,
  sanitizeClientAiError,
  saveAiDraftCache,
} from '../../utils/aiClient';
import { buildLocalDiagnosticSynthesis } from '../../utils/offlineRuleEngineStore';
import { LEAD_STATUS_OPTIONS, PRIORIDADE_OPTIONS } from '../../utils/panelFieldCatalog';
import { InlineStatusSelect } from './SmartFieldControls';
import { LeadQuickDrawer } from './PanelQuickDrawers';
import type { LeadFollowUpScript } from '../../utils/nextLevelUpgradesEngine';
import { computeLeadSlaAlerts } from '../../utils/strategicUpgradesEngine';
import {
  findOrphanedConvertedLeads,
  hasActiveLinkedClient,
  shouldAutoConvertOnStageChange,
} from '../../utils/leadConversionHelpers';
import {
  isLeadSlaBreached,
  summarizeLeadDiagnosticIntelligence,
} from '../../utils/diagnosticWorkflowHelpers';
import { translateAppError } from '../../services/errorService';
type PanelTheme = 'light' | 'dark';

interface PainelLeadsProps {
  role: UserRole;
  userProfile: UserProfile;
  empresa: EmpresaConfig;
  leads: Lead[];
  clients: Client[];
  tasks: Task[];
  staffUsers?: UserProfile[];
  visaCategories: VisaCategory[];
  visaRequirements: VisaRequirement[];
  legalSources: LegalSource[];
  activeRules: DiagnosticRuleVersion;
  messageTemplates: MessageTemplate[];
  panelTheme?: PanelTheme;
  onToggleTheme?: () => void;
  onRefresh: () => Promise<void>;
  onLogWhatsApp: (clientId: string | undefined, caseId: string | undefined, assunto: string, msg: string) => Promise<void>;
  onOpenCase: (caseId: string) => void;
  onOpenClients?: () => void;
  onOpenConvertWizard?: (lead: Lead) => void;
}

export const PainelLeads: React.FC<PainelLeadsProps> = ({
  role,
  userProfile,
  empresa,
  leads,
  clients,
  tasks,
  staffUsers = [],
  visaCategories,
  visaRequirements,
  legalSources,
  activeRules,
  messageTemplates,
  onRefresh,
  onLogWhatsApp,
  onOpenCase,
  onOpenClients,
  onOpenConvertWizard,
}) => {
  const [view, setView] = useState<'lista' | 'kanban' | 'inteligencia'>(() => {
    try {
      const saved = window.localStorage.getItem('dm_leads_view');
      if (saved === 'lista' || saved === 'kanban' || saved === 'inteligencia') return saved;
    } catch {
      // ignore storage errors
    }
    return 'lista';
  });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [smartFilter, setSmartFilter] = useState<
    | 'todos'
    | 'sla_estourado'
    | 'alta_urgente'
    | 'confianca_baixa'
    | 'abandonados'
    | 'revisar_consultor'
    | 'quente'
    | 'com_familia'
    | 'com_docs_extras'
  >('todos');
  const [periodDays, setPeriodDays] = useState<number>(0);

  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [inspectingLead, setInspectingLead] = useState<Lead | null>(null);
  const [whatIfAnswers, setWhatIfAnswers] = useState<DiagnosticAnswers | null>(null);
  const [lawModalOpen, setLawModalOpen] = useState(false);
  const [movingLeadId, setMovingLeadId] = useState<string | null>(null);
  const [optimisticLeads, setOptimisticLeads] = useState<Record<string, Lead>>({});

  const [aiDraft, setAiDraft] = useState<AiDiagnosticDraft | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiProgress, setAiProgress] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [convertModality, setConvertModality] = useState<PaidConsultancyModality>('completa');
  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedTplId, setSelectedTplId] = useState(messageTemplates[0]?.id || '');

  const engineOptions = useMemo(
    () => ({
      ruleVersion: activeRules,
      custosPadrao: empresa.custosPadrao,
      honorariosMinBrl: activeRules.honorariosMinBrl ?? empresa.honorariosPadraoMinBrl,
      honorariosMaxBrl: activeRules.honorariosMaxBrl ?? empresa.honorariosPadraoMaxBrl,
      taxaCambioBrlClp: activeRules.taxaCambioBrlClp ?? empresa.taxaCambioBrlClp,
      taxaCambioUsdBrl: activeRules.taxaCambioUsdBrl ?? empresa.taxaCambioUsdBrl,
    }),
    [activeRules, empresa],
  );

  const effectiveLeads = useMemo(
    () => leads.map((l) => optimisticLeads[l.id] || l),
    [leads, optimisticLeads],
  );

  const intelligence = useMemo(
    () => computeDiagnosticIntelligence(effectiveLeads, periodDays > 0 ? periodDays : undefined),
    [effectiveLeads, periodDays],
  );

  const duplicateGroups = useMemo(() => {
    const map = new Map<string, Lead[]>();
    for (const l of effectiveLeads) {
      if (l.motivoPerda === 'Lead duplicado mesclado') continue;
      const emailKey = (l.email || '').trim().toLowerCase();
      const phoneDigits = (l.whatsapp || '').replace(/\D/g, '');
      const key = emailKey || (phoneDigits.length >= 8 ? phoneDigits : l.id);
      const arr = map.get(key) || [];
      arr.push(l);
      map.set(key, arr);
    }
    return Array.from(map.values()).filter((g) => g.length > 1);
  }, [effectiveLeads]);

  const filtered = useMemo(() => {
    return effectiveLeads
      .filter((l) => {
        if (view !== 'kanban' && statusFilter !== 'Todos' && l.statusFunil !== statusFilter) return false;
        if (smartFilter === 'sla_estourado' && !isLeadSlaBreached(l, 2)) return false;
        if (smartFilter === 'alta_urgente' && l.prioridade !== 'Alta' && l.prioridade !== 'Urgente') return false;
        if (smartFilter === 'confianca_baixa' && l.confianca !== 'Baixa') return false;
        if (smartFilter === 'abandonados' && l.statusConclusao !== 'Abandonado' && l.statusConclusao !== 'Em andamento') {
          return false;
        }
        if (smartFilter === 'revisar_consultor' && !(l.respostasTriagem?.riscoConsultaConsultor?.length)) return false;
        if (smartFilter === 'quente' && l.temperatura !== 'Quente') return false;
        if (
          smartFilter === 'com_familia' &&
          !(
            l.respostasTriagem?.familiaAcompanhante &&
            ((l.respostasTriagem.quantidadeDependentes || 0) > 0 ||
              (l.respostasTriagem.pessoasFamilia || []).some((p) => p.papel !== 'Titular'))
          )
        ) {
          return false;
        }
        if (
          smartFilter === 'com_docs_extras' &&
          !(
            (l.respostasTriagem?.documentosComplementares?.length || 0) > 0 ||
            Boolean(l.respostasTriagem?.outrosDocumentosDescricao?.trim())
          )
        ) {
          return false;
        }
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            l.nome.toLowerCase().includes(q) ||
            l.email.toLowerCase().includes(q) ||
            l.whatsapp.toLowerCase().includes(q) ||
            (l.subcategoriaSugerida || '').toLowerCase().includes(q) ||
            (l.utmCampaign || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [effectiveLeads, view, search, statusFilter, smartFilter]);

  const hasActiveFilters = Boolean(
    search.trim() || smartFilter !== 'todos' || (view !== 'kanban' && statusFilter !== 'Todos'),
  );

  const handleClearFilters = () => {
    setSearch('');
    setSmartFilter('todos');
    if (view !== 'kanban') setStatusFilter('Todos');
  };

  const openInspectModal = (lead: Lead) => {
    setInspectingLead(lead);
    setWhatIfAnswers(lead.respostasTriagem ? { ...lead.respostasTriagem } : null);
    setAiDraft(loadAiDraftCache<AiDiagnosticDraft>(`diagnostico_lead_${lead.id}`));
    setAiProgress(null);
    setAiError(null);
  };

  const inspectedResult = useMemo(() => {
    if (!inspectingLead?.respostasTriagem) return null;
    return runDiagnosticEngine(inspectingLead.respostasTriagem, visaCategories, visaRequirements, legalSources, engineOptions);
  }, [inspectingLead, visaCategories, visaRequirements, legalSources, engineOptions]);

  const whatIfComparison = useMemo(() => {
    if (!inspectingLead?.respostasTriagem || !whatIfAnswers) return null;
    return compareWhatIfScenarios(
      inspectingLead.respostasTriagem,
      whatIfAnswers,
      visaCategories,
      visaRequirements,
      legalSources,
      engineOptions,
    );
  }, [inspectingLead, whatIfAnswers, visaCategories, visaRequirements, legalSources, engineOptions]);

  const handleRefineInspectAi = async (forceRefresh = false) => {
    if (!inspectingLead?.respostasTriagem || !inspectedResult || aiLoading) return;
    const rawAnswers = inspectingLead.respostasTriagem;
    setAiLoading(true);
    setAiProgress(forceRefresh ? 'Consultando IA (atualização forçada)...' : 'Verificando cache local e iniciando análise...');
    setAiError(null);
    try {
      const sanitizedAnswersForAi = {
        localizacao: rawAnswers.localizacao,
        faixaEtaria: rawAnswers.faixaEtaria,
        dataNascimentoTitular: rawAnswers.dataNascimentoTitular,
        estadoCivilTitular: rawAnswers.estadoCivilTitular,
        diasTuristaNoChile: rawAnswers.diasTuristaNoChile,
        jaProrrogouTurismo: rawAnswers.jaProrrogouTurismo,
        mesesResidenciaChile: rawAnswers.mesesResidenciaChile,
        residenteSubcategoriaAtual: rawAnswers.residenteSubcategoriaAtual,
        residenteVenceEmDias: rawAnswers.residenteVenceEmDias,
        residenteMesesForaUltimoAno: rawAnswers.residenteMesesForaUltimoAno,
        entradaRecenteChileTurista: rawAnswers.entradaRecenteChileTurista,
        nacionalidadeBrasileira: rawAnswers.nacionalidadeBrasileira,
        possuiSegundaNacionalidade: rawAnswers.possuiSegundaNacionalidade,
        segundaNacionalidadeQual: rawAnswers.segundaNacionalidadeQual,
        passaporteStatus: rawAnswers.passaporteStatus,
        passaporteValidadeMeses: rawAnswers.passaporteValidadeMeses,
        vinculoFamiliarChile: rawAnswers.vinculoFamiliarChile,
        vinculoTipo: rawAnswers.vinculoTipo,
        familiarStatusChile: rawAnswers.familiarStatusChile,
        vinculoFormalizado: rawAnswers.vinculoFormalizado,
        composicaoFamiliar: rawAnswers.composicaoFamiliar,
        objetivo: rawAnswers.objetivo,
        possuiOfertaTrabalhoFormal: rawAnswers.possuiOfertaTrabalhoFormal,
        contratoNotariadoEmpresaChilena: rawAnswers.contratoNotariadoEmpresaChilena,
        possuiMatriculaReconhecida: rawAnswers.possuiMatriculaReconhecida,
        possuiRendaPassiva: rawAnswers.possuiRendaPassiva,
        faixaRendaMensalUsd: rawAnswers.faixaRendaMensalUsd,
        possuiCapitalComprovadoOrigem: rawAnswers.possuiCapitalComprovadoOrigem,
        investimentoAcima500kUsd: rawAnswers.investimentoAcima500kUsd,
        profissaoRegulamentada: rawAnswers.profissaoRegulamentada,
        jaTeveResidenciaDefinitiva: rawAnswers.jaTeveResidenciaDefinitiva,
        motivoPerdaDefinitiva: rawAnswers.motivoPerdaDefinitiva,
        possuiCartaConviteNegocios: rawAnswers.possuiCartaConviteNegocios,
        acordoInternacionalTipo: rawAnswers.acordoInternacionalTipo,
        overstay: rawAnswers.overstay,
        ordenAbandono: rawAnswers.ordenAbandono,
        rejeicaoAnterior: rawAnswers.rejeicaoAnterior,
        antecedentesCriminais: rawAnswers.antecedentesCriminais,
        ingressoPassoNaoHabilitado: rawAnswers.ingressoPassoNaoHabilitado,
        expulsaoProibicaoIngresso: rawAnswers.expulsaoProibicaoIngresso,
        morouOutroPaisUltimos5Anos: rawAnswers.morouOutroPaisUltimos5Anos,
        outrosPaisesResidencia: rawAnswers.outrosPaisesResidencia,
        riscoConsultaConsultor: rawAnswers.riscoConsultaConsultor,
        modalidadeTrabalho: rawAnswers.modalidadeTrabalho,
        escolaridadeNivel: rawAnswers.escolaridadeNivel,
        reservaFinanceiraFaixa: rawAnswers.reservaFinanceiraFaixa,
        familiaAcompanhante: rawAnswers.familiaAcompanhante,
        quantidadeDependentes: rawAnswers.quantidadeDependentes,
        prazoPretendido: rawAnswers.prazoPretendido,
        documentosJaPossui: rawAnswers.documentosJaPossui,
        documentosComplementares: rawAnswers.documentosComplementares,
        outrosDocumentosDescricao: rawAnswers.outrosDocumentosDescricao,
      };

      const draft = await callAiEndpoint<AiDiagnosticDraft>(
        '/api/ai/diagnostico',
        {
          answers: sanitizedAnswersForAi,
          subcategoriaRecomendada: inspectedResult.recomendada
            ? `${inspectedResult.recomendada.visa.codigo} - ${inspectedResult.recomendada.visa.nomePortugues}`
            : '',
          subcategoriaDetalhes: inspectedResult.recomendada
            ? {
                codigo: inspectedResult.recomendada.visa.codigo,
                nomePortugues: inspectedResult.recomendada.visa.nomePortugues,
                nomeEspanhol: inspectedResult.recomendada.visa.nomeEspanhol,
                permiteDentroChile: inspectedResult.recomendada.visa.permiteDentroChile,
                permiteTrabalhar: inspectedResult.recomendada.visa.permiteTrabalhar,
                levaDefinitiva: inspectedResult.recomendada.visa.levaDefinitiva,
                mesesDefinitiva: inspectedResult.recomendada.visa.mesesDefinitiva,
                motivo: inspectedResult.recomendada.motivo,
              }
            : null,
          radarViabilidade: {
            total: inspectedResult.viabilidade.total,
            veredito: inspectedResult.viabilidade.veredito,
            confianca: inspectedResult.confianca,
            dimensoes: inspectedResult.viabilidade.dimensoes.map((d) => ({
              nome: d.nome,
              pontos: d.pontos,
              maximo: d.maximo,
              percentual: d.maximo > 0 ? Math.round((d.pontos / d.maximo) * 100) : 0,
              observacao: d.observacao,
            })),
          },
          alternativas: inspectedResult.top3.slice(1, 3).map((alt) => ({
            codigo: alt.visa.codigo,
            nomePortugues: alt.visa.nomePortugues,
            nota: alt.nota,
            permiteDentroChile: alt.visa.permiteDentroChile,
          })),
          flagsRisco: inspectedResult.flagsRisco.map((f) => ({
            campo: f.campo,
            severidade: f.severidade,
            orientacao: f.orientacao,
          })),
          flagsRevisaoConsultor: inspectedResult.flagsRevisaoConsultor.map((f) => f.label),
          contradicoes: inspectedResult.contradicoes.map((c) => c.titulo),
          alertas: inspectedResult.alertas.slice(0, 8),
          prontidaoDocumental: {
            percentualInicial: inspectedResult.checklistProntidao.percentualInicial,
            semaforo: inspectedResult.checklistProntidao.semaforo,
            itensValidadeCurtaPendentes: inspectedResult.checklistProntidao.itens
              .filter((i) => i.statusInicial === 'Crítico / Validade curta')
              .map((i) => i.nomeDocumento),
          },
          regrasAcionadas: inspectedResult.regrasAcionadas,
          visaCategories: visaCategories.slice(0, 16).map((v) => ({
            codigo: v.codigo,
            nomePortugues: v.nomePortugues,
            permiteDentroChile: v.permiteDentroChile,
          })),
          legalSources: compactLegalSourcesForAi(inspectedResult.fontesLegais),
        },
        {
          allowPublic: true,
          streamProgress: false,
          onProgress: (msg) => setAiProgress(msg),
          bypassCache: forceRefresh,
        },
      );
      setAiDraft(draft);
      saveAiDraftCache(`diagnostico_lead_${inspectingLead.id}`, draft);
    } catch (err) {
      const msg = sanitizeClientAiError(err);
      if (
        (typeof navigator !== 'undefined' && navigator.onLine === false) ||
        msg.includes('Tempo limite excedido') ||
        msg.includes('Falha de conexão') ||
        msg.includes('instabilidade') ||
        msg.includes('Não foi possível gerar o rascunho agora')
      ) {
        const localDraft = buildLocalDiagnosticSynthesis(
          rawAnswers,
          inspectedResult,
          'Conexão com o servidor de IA indisponível no momento. Parecer estruturado automaticamente pelo motor determinístico de regras.',
        );
        setAiDraft(localDraft);
      } else {
        setAiError(msg);
      }
    } finally {
      setAiLoading(false);
      setAiProgress(null);
    }
  };

  const handleQuickUpdateLead = async (lead: Lead, patch: LeadQuickEditPatch) => {
    const updatedLead = buildUpdatedLeadFromPatch(lead, patch);
    setMovingLeadId(lead.id);
    setOptimisticLeads((prev) => ({ ...prev, [lead.id]: updatedLead }));
    setFeedback(null);
    try {
      // Se o status for movido para "Fechado" e ainda não houver ficha de cliente ativa,
      // converte automaticamente em Cliente + Caso para nunca gerar lead "Fechado" órfão.
      if (shouldAutoConvertOnStageChange(lead, updatedLead.statusFunil, clients, role)) {
        const res = await convertLeadToClientAndCaseEnhanced({
          lead: updatedLead,
          clients,
          visaCategories,
          visaRequirements,
          legalSources,
          activeRules,
          empresa,
          role,
          autorNome: userProfile.nome || userProfile.email,
          modalidadeConsultoria: updatedLead.modalidadeInteresse || convertModality,
        });
        setFeedback(
          `Lead "${lead.nome}" fechado e convertido automaticamente! Cliente ${res.clientReused ? 'atualizado' : 'criado em Clientes'} e processo aberto (${res.docsCount} doc(s), ${res.tasksCount} tarefa(s)).`,
        );
        await onRefresh();
        return;
      }

      if (
        updatedLead.statusFunil === 'Fechado' &&
        !hasActiveLinkedClient(lead, clients) &&
        role !== 'admin' &&
        role !== 'consultor'
      ) {
        setFeedback(
          `Lead "${lead.nome}" marcado como Fechado. Peça a um Admin ou Consultor para concluir a criação da ficha em Clientes.`,
        );
      }

      await saveDocumentAudited(
        'leads',
        lead.id,
        updatedLead as unknown as Record<string, unknown>,
        false,
        role,
        'edicao_rapida_lead',
        {
          statusFunil: lead.statusFunil,
          prioridade: lead.prioridade,
          temperatura: lead.temperatura,
        },
      );
      if (updatedLead.statusFunil !== 'Fechado' || hasActiveLinkedClient(lead, clients)) {
        setFeedback(`Lead "${lead.nome}" atualizado: ${updatedLead.statusFunil} · Prioridade ${updatedLead.prioridade}.`);
      }
      await onRefresh();
    } catch (err) {
      setOptimisticLeads((prev) => {
        const clone = { ...prev };
        delete clone[lead.id];
        return clone;
      });
      const msg = translateAppError(err, { source: 'painel-leads-quick-update', operation: 'write' }).message;
      setFeedback(`Erro ao atualizar/converter lead: ${msg}`);
      throw err instanceof Error ? err : new Error(msg);
    } finally {
      setMovingLeadId(null);
      setOptimisticLeads((prev) => {
        const clone = { ...prev };
        delete clone[lead.id];
        return clone;
      });
    }
  };

  const [inlineSavingLeadId, setInlineSavingLeadId] = useState<string | null>(null);

  const handleInlineFieldChange = async (
    lead: Lead,
    patch: Partial<Pick<Lead, 'statusFunil' | 'prioridade' | 'temperatura'>>,
  ) => {
    setInlineSavingLeadId(lead.id);
    try {
      await handleQuickUpdateLead(lead, {
        statusFunil: patch.statusFunil ?? lead.statusFunil,
        prioridade: patch.prioridade ?? lead.prioridade,
        temperatura: patch.temperatura ?? lead.temperatura,
        motivoPerda: lead.motivoPerda,
        notas: lead.notas,
      });
    } finally {
      setInlineSavingLeadId(null);
    }
  };

  const handleMoveLeadStage = async (
    lead: Lead,
    nextStage: Lead['statusFunil'],
    motivoPerda?: string,
  ) => {
    if (lead.statusFunil === nextStage) return;
    await handleQuickUpdateLead(lead, {
      statusFunil: nextStage,
      prioridade: lead.prioridade,
      temperatura: lead.temperatura,
      motivoPerda,
      notas: lead.notas,
    });
  };

  const [deleteTargetLead, setDeleteTargetLead] = useState<Lead | null>(null);
  const [deletingLead, setDeletingLead] = useState(false);

  const canDeleteLead = role === 'admin' || role === 'consultor';

  const requestDeleteLead = (lead: Lead) => {
    if (!canDeleteLead) return;
    setDeleteTargetLead(lead);
  };

  const confirmDeleteLead = async () => {
    if (!deleteTargetLead || !canDeleteLead) return;
    setDeletingLead(true);
    try {
      await deleteDocumentAudited('leads', deleteTargetLead.id, role, deleteTargetLead);
      if (editingLead?.id === deleteTargetLead.id) setEditingLead(null);
      if (inspectingLead?.id === deleteTargetLead.id) setInspectingLead(null);
      setDeleteTargetLead(null);
      setFeedback(`Lead "${deleteTargetLead.nome}" excluído com registro na subcoleção de auditoria.`);
      await onRefresh();
    } finally {
      setDeletingLead(false);
    }
  };

  const handleExportLeadLgpd = (lead: Lead) => {
    const blob = new Blob([JSON.stringify(lead, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dados-titular-${lead.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConvert = async (lead: Lead, modalityOverride?: PaidConsultancyModality) => {
    if (role !== 'admin' && role !== 'consultor') {
      setFeedback('Apenas Admin ou Consultor podem converter leads em Clientes e Casos.');
      return;
    }
    const chosenModality = modalityOverride || lead.modalidadeInteresse || convertModality;
    setConvertingId(lead.id);
    setFeedback(null);
    try {
      const res = await convertLeadToClientAndCaseEnhanced({
        lead,
        clients,
        visaCategories,
        visaRequirements,
        legalSources,
        activeRules,
        empresa,
        role,
        autorNome: userProfile.nome || userProfile.email,
        modalidadeConsultoria: chosenModality,
      });
      setFeedback(
        `Lead "${lead.nome}" convertido na modalidade ${CONSULTANCY_PLANS[chosenModality].nome}! Cliente ${res.clientReused ? 'reutilizado/reativado' : 'criado em Clientes'}, processo aberto com ${res.docsCount} documento(s) e ${res.tasksCount} tarefa(s).`,
      );
      await onRefresh();
    } catch (err) {
      const msg = translateAppError(err, { source: 'painel-leads-convert', operation: 'write' }).message;
      setFeedback(`Não foi possível converter "${lead.nome}" em cliente: ${msg}`);
    } finally {
      setConvertingId(null);
    }
  };

  const orphanedConvertedLeads = useMemo(
    () => findOrphanedConvertedLeads(leads, clients),
    [leads, clients],
  );

  const handleSyncOrphanedConvertedLeads = async () => {
    if (orphanedConvertedLeads.length === 0) return;
    if (role !== 'admin' && role !== 'consultor') {
      setFeedback('Apenas Admin ou Consultor podem sincronizar leads fechados em Clientes.');
      return;
    }
    setBusyAction(true);
    setFeedback(null);
    let created = 0;
    let failed = 0;
    const workingClients = [...clients];
    try {
      for (const orphan of orphanedConvertedLeads) {
        try {
          const res = await convertLeadToClientAndCaseEnhanced({
            lead: orphan,
            clients: workingClients,
            visaCategories,
            visaRequirements,
            legalSources,
            activeRules,
            empresa,
            role,
            autorNome: userProfile.nome || userProfile.email,
            modalidadeConsultoria: orphan.modalidadeInteresse || convertModality,
          });
          if (!workingClients.some((c) => c.id === res.clientId)) {
            workingClients.push({
              id: res.clientId,
              nomeCompleto: orphan.nome,
              cpf: '',
              email: orphan.email.trim().toLowerCase(),
              whatsapp: orphan.whatsapp,
              portalLiberado: false,
              statusAcessoPortal: 'Pendente liberação',
              arquivado: false,
              createdAt: new Date().toISOString(),
            });
          }
          created += 1;
        } catch {
          failed += 1;
        }
      }
      await onRefresh();
      setFeedback(
        failed === 0
          ? `${created} lead(s) fechado(s) sincronizado(s) com sucesso em Clientes e Processos.`
          : `${created} lead(s) sincronizado(s) em Clientes; ${failed} falhou(aram) — verifique permissões ou dados de contato.`,
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleRecalculateSelected = async () => {
    if (selectedLeadIds.length === 0) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const targets = leads.filter((l) => selectedLeadIds.includes(l.id));
      const count = await recalculateLeadsWithRules(
        targets,
        activeRules,
        visaCategories,
        visaRequirements,
        legalSources,
        empresa,
        role,
      );
      setSelectedLeadIds([]);
      setFeedback(`${count} lead(s) recalculado(s) com a versão ${activeRules.versao} (histórico anterior preservado).`);
      await onRefresh();
    } finally {
      setBusyAction(false);
    }
  };

  const handleSyncFollowUps = async () => {
    setBusyAction(true);
    setFeedback(null);
    try {
      const count = await syncDiagnosticFollowUpTasks(leads, tasks, role);
      setFeedback(
        count > 0
          ? `${count} lembrete(s)/tarefa(s) criado(s) para follow-up 24h/72h e retomada de diagnósticos abandonados.`
          : 'Todos os lembretes de follow-up e retomada já estão sincronizados.',
      );
      await onRefresh();
    } finally {
      setBusyAction(false);
    }
  };

  const handleMergeDuplicates = async () => {
    if (duplicateGroups.length === 0) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      let merged = 0;
      for (const group of duplicateGroups) {
        const sorted = [...group].sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
        const primary = sorted[0];
        const extras = sorted.slice(1);
        const mergedNotes = [primary.notas, ...extras.map((e) => e.notas)].filter(Boolean).join(' | ');
        await saveDocumentAudited(
          'leads',
          primary.id,
          { ...primary, notas: mergedNotes },
          false,
          role,
          'mesclar_duplicado_principal',
        );
        for (const dup of extras) {
          if (role === 'admin') {
            await deleteDocumentAudited('leads', dup.id, role, dup);
          } else {
            await saveDocumentAudited(
              'leads',
              dup.id,
              { ...dup, statusFunil: 'Perdido', motivoPerda: 'Lead duplicado mesclado' },
              false,
              role,
              'mesclar_duplicado_secundario',
            );
          }
          merged += 1;
        }
      }
      setFeedback(`${merged} lead(s) duplicado(s) mesclado(s) com auditoria.`);
      await onRefresh();
    } finally {
      setBusyAction(false);
    }
  };

  const handleSendTemplate = async (lead: Lead) => {
    const tpl = messageTemplates.find((t) => t.id === selectedTplId) || messageTemplates[0];
    if (!tpl) return;
    const text = applyTemplateVariables(tpl.corpo, {
      nome_cliente: lead.nome,
      subcategoria_visto: lead.subcategoriaSugerida || lead.interesse,
      documento_nome: 'Checklist inicial',
      motivo_reprovacao: '',
      prazo_data: formatDateBR(new Date()),
      valor: '',
      chave_pix: '',
    });
    openExternalSafe(buildWhatsAppUrl(lead.whatsapp, text));
    if (lead.statusFunil === 'Novo' && !lead.primeiroContatoEm) {
      await saveDocumentAudited(
        'leads',
        lead.id,
        { ...lead, statusFunil: 'Contatado', primeiroContatoEm: new Date().toISOString() },
        false,
        role,
        'primeiro_contato_whatsapp',
      );
    }
    await onLogWhatsApp(lead.convertedClientId, lead.convertedCaseId, `WhatsApp Lead: ${tpl.titulo}`, text);
  };

  const handleSendCadenceScript = async (lead: Lead, script: LeadFollowUpScript) => {
    openExternalSafe(buildWhatsAppUrl(lead.whatsapp, script.message));
    if (lead.statusFunil === 'Novo' && !lead.primeiroContatoEm) {
      await saveDocumentAudited(
        'leads',
        lead.id,
        { ...lead, statusFunil: 'Contatado', primeiroContatoEm: new Date().toISOString() },
        false,
        role,
        'primeiro_contato_cadencia_whatsapp',
      );
      await onRefresh();
    }
    await onLogWhatsApp(
      lead.convertedClientId,
      lead.convertedCaseId,
      `Cadência WhatsApp (${script.dayLabel}): ${script.title}`,
      script.message,
    );
  };

  const toggleSelect = (id: string) => {
    setSelectedLeadIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const [bulkStatusTarget, setBulkStatusTarget] = useState<Lead['statusFunil'] | ''>('');

  const leadKpiMetrics = useMemo(() => {
    const slaAlerts = computeLeadSlaAlerts(leads, { slaThresholdHours: 2 });
    const slaBreachedCount = slaAlerts.filter((item) => item.slaBreached).length;
    const novosCount = leads.filter((l) => l.statusFunil === 'Novo').length;
    const quentesCount = leads.filter((l) => l.temperatura === 'Quente' && l.statusFunil !== 'Perdido' && l.statusFunil !== 'Fechado').length;
    const convertidosCount = leads.filter((l) => Boolean(l.convertedCaseId) || l.statusFunil === 'Fechado').length;
    return {
      total: leads.length,
      novosCount,
      quentesCount,
      slaBreachedCount,
      convertidosCount,
    };
  }, [leads]);

  const handleBulkStatusUpdate = async () => {
    if (!bulkStatusTarget || selectedLeadIds.length === 0) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const targets = leads.filter((l) => selectedLeadIds.includes(l.id));
      let convertedCount = 0;
      const workingClients = [...clients];
      for (const target of targets) {
        if (shouldAutoConvertOnStageChange(target, bulkStatusTarget, workingClients, role)) {
          const res = await convertLeadToClientAndCaseEnhanced({
            lead: target,
            clients: workingClients,
            visaCategories,
            visaRequirements,
            legalSources,
            activeRules,
            empresa,
            role,
            autorNome: userProfile.nome || userProfile.email,
            modalidadeConsultoria: target.modalidadeInteresse || convertModality,
          });
          if (!workingClients.some((c) => c.id === res.clientId)) {
            workingClients.push({
              id: res.clientId,
              nomeCompleto: target.nome,
              cpf: '',
              email: target.email.trim().toLowerCase(),
              whatsapp: target.whatsapp,
              portalLiberado: false,
              statusAcessoPortal: 'Pendente liberação',
              arquivado: false,
              createdAt: new Date().toISOString(),
            });
          }
          convertedCount += 1;
          continue;
        }
        const patch: Partial<Lead> = {
          statusFunil: bulkStatusTarget,
          ...(bulkStatusTarget !== 'Novo' && !target.primeiroContatoEm
            ? { primeiroContatoEm: new Date().toISOString() }
            : {}),
        };
        await saveDocumentAudited(
          'leads',
          target.id,
          { ...target, ...patch },
          false,
          role,
          'atualizacao_em_lote_funil_lead',
          { statusFunil: target.statusFunil },
        );
      }
      setFeedback(
        convertedCount > 0
          ? `${targets.length} lead(s) movido(s) para "${bulkStatusTarget}" e ${convertedCount} ficha(s) criada(s) em Clientes.`
          : `${targets.length} lead(s) movido(s) para "${bulkStatusTarget}" com auditoria.`,
      );
      setSelectedLeadIds([]);
      setBulkStatusTarget('');
      await onRefresh();
    } catch (err) {
      setFeedback(
        `Erro ao atualizar leads em lote: ${translateAppError(err, { source: 'painel-leads-bulk', operation: 'write' }).message}`,
      );
    } finally {
      setBusyAction(false);
    }
  };

  const getPriorityBadge = (p: Lead['prioridade']) => {
    if (p === 'Urgente') return 'bg-red-50 dark:bg-red-950/40 text-[#C82333] dark:text-red-400 border-red-200 dark:border-red-800/70';
    if (p === 'Alta') return 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/70';
    if (p === 'Média') return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    return 'bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700';
  };

  return (
    <div className="space-y-5 min-w-0 w-full">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Gestão de Leads &amp; Diagnósticos</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Triagem por prioridade e confiança, edição em 1 clique, gaveta rápida e conversão guiada
          </p>
        </div>
        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 shrink-0">
          <div className="flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg shrink-0">
            {[
              { id: 'lista', label: 'Lista' },
              { id: 'kanban', label: 'Kanban' },
              { id: 'inteligencia', label: 'Métricas' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  const next = t.id as typeof view;
                  setView(next);
                  try {
                    window.localStorage.setItem('dm_leads_view', next);
                  } catch {
                    // ignore
                  }
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  view === t.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleSyncFollowUps()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <BellPlus className="w-3.5 h-3.5 text-[var(--color-primary)] dark:text-sky-400" />
            Sincronizar Follow-ups
          </button>
          <button
            type="button"
            onClick={() =>
              exportToCSV(
                'leads-dm-integra',
                ['Nome', 'E-mail', 'WhatsApp', 'Origem', 'UTM', 'Conclusão', 'Prioridade', 'Temperatura', 'Confiança', 'Funil', 'Subcategoria', 'Nota', 'Versão Regras', 'Data'],
                filtered.map((l) => [
                  l.nome,
                  l.email,
                  l.whatsapp,
                  l.origem,
                  [l.utmSource, l.utmMedium, l.utmCampaign].filter(Boolean).join('/'),
                  l.statusConclusao || 'Concluído',
                  l.prioridade,
                  l.temperatura || '',
                  l.confianca || '',
                  l.statusFunil,
                  l.subcategoriaSugerida,
                  l.notaViabilidade,
                  l.versaoRegras || '',
                  formatDateBR(l.createdAt),
                ]),
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-xs text-emerald-900 dark:text-emerald-200 font-medium">
          {feedback}
        </div>
      )}

      {duplicateGroups.length > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/60 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
            <span>
              Detectado(s) <strong>{duplicateGroups.length}</strong> grupo(s) de leads com mesmo e-mail ou WhatsApp.
            </span>
          </div>
          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleMergeDuplicates()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700/60 font-semibold text-slate-800 dark:text-slate-100 hover:bg-amber-100/40 dark:hover:bg-slate-700"
          >
            <GitMerge className="w-3.5 h-3.5" />
            Mesclar duplicados
          </button>
        </div>
      )}

      {/* PAINEL DE INTELIGÊNCIA DO DIAGNÓSTICO */}
      {view === 'inteligencia' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[var(--color-primary)] dark:text-sky-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Métricas de Diagnóstico, Funil e Abandono</h2>
            </div>
            <select
              value={periodDays}
              onChange={(e) => setPeriodDays(Number(e.target.value))}
              aria-label="Filtrar período das métricas"
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value={0}>Todo o histórico</option>
              <option value={7}>Últimos 7 dias</option>
              <option value={30}>Últimos 30 dias</option>
              <option value={90}>Últimos 90 dias</option>
            </select>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total de diagnósticos', val: String(intelligence.totalLeads), sub: `${intelligence.concluidos} concluído(s)` },
              { label: 'Taxa de conclusão', val: `${intelligence.taxaConclusaoPct}%`, sub: `${intelligence.abandonados} abandonado(s) · ${intelligence.emAndamento} andamento` },
              { label: 'Conversão Lead → Cliente', val: `${intelligence.taxaConversaoLeadClientePct}%`, sub: `Tempo médio contato: ${intelligence.tempoMedioAteContatoHoras !== null ? `${intelligence.tempoMedioAteContatoHoras}h` : '—'}` },
              { label: 'BR com alerta saída Chile', val: `${intelligence.percentualBrasileirosComSaidaChilePct}%`, sub: `Risco alto: ${intelligence.leadsComRiscoAlto} · Confiança baixa: ${intelligence.leadsConfiancaBaixa}` },
            ].map((k) => (
              <div key={k.label} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">{k.label}</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">{k.val}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Abandono por Etapa */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Abandono / Parada por Etapa do Formulário</h3>
              <div className="space-y-2.5">
                {intelligence.abandonoPorEtapa.map((st) => (
                  <div key={st.etapa} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">{st.nome}</span>
                      <span className="tabular-nums text-slate-600 dark:text-slate-400">
                        {st.quantidade} ({st.percentualPct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-[#C82333]" style={{ width: `${st.percentualPct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Subcategorias mais indicadas */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Subcategorias Mais Indicadas</h3>
              {intelligence.subcategoriasMaisIndicadas.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">Sem diagnósticos concluídos no período.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {intelligence.subcategoriasMaisIndicadas.slice(0, 8).map((s) => (
                    <li key={s.subcategoria} className="py-2 flex justify-between gap-2">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{s.subcategoria}</span>
                      <span className="font-bold tabular-nums text-[var(--color-primary)] dark:text-sky-400">{s.total}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Origens e UTM */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Origem dos Leads &amp; Campanhas UTM</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-semibold text-slate-600 dark:text-slate-400 mb-2">Por canal</p>
                  <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                    {intelligence.porOrigem.map((o) => (
                      <li key={o.origem} className="flex justify-between">
                        <span>{o.origem}</span>
                        <span className="font-semibold tabular-nums">
                          {o.total} ({o.fechados} fech.)
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-slate-600 dark:text-slate-400 mb-2">Por UTM (Source/Medium/Campaign)</p>
                  <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                    {intelligence.porUtm.slice(0, 6).map((u) => (
                      <li key={u.utm} className="flex justify-between gap-2">
                        <span className="truncate">{u.utm}</span>
                        <span className="font-semibold tabular-nums shrink-0">{u.total}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Heatmap de Campos em Branco */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Heatmap de Perguntas Deixadas em Branco</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Ajuda a identificar perguntas confusas ou com alta taxa de omissão no diagnóstico.
              </p>
              <div className="space-y-2">
                {intelligence.heatmapCamposEmBranco.slice(0, 7).map((h) => (
                  <div key={h.campo} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-700 dark:text-slate-300">{h.rotulo}</span>
                      <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                        {h.percentualPct}% ({h.emBranco}/{h.totalElegiveis})
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full"
                        style={{
                          width: `${h.percentualPct}%`,
                          backgroundColor: h.percentualPct >= 50 ? '#C82333' : h.percentualPct >= 25 ? '#D4AF37' : 'var(--color-primary)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {orphanedConvertedLeads.length > 0 && (role === 'admin' || role === 'consultor') && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0 text-xs">
                  <p className="font-semibold text-amber-950 dark:text-amber-200">
                    {orphanedConvertedLeads.length} lead(s) marcado(s) como Fechado ainda sem ficha ativa em Clientes
                  </p>
                  <p className="text-amber-800 dark:text-amber-300/90 mt-0.5">
                    Sincronize em 1 clique para criar automaticamente a ficha em Clientes, o processo migratório e o checklist inicial.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleSyncOrphanedConvertedLeads()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] text-xs font-semibold hover:opacity-95 disabled:opacity-50 whitespace-nowrap"
                >
                  <ArrowRightCircle className="w-3.5 h-3.5" />
                  {busyAction ? 'Sincronizando...' : `Criar ${orphanedConvertedLeads.length} cliente(s) agora`}
                </button>
                {onOpenClients && (
                  <button
                    type="button"
                    onClick={onOpenClients}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100/60 dark:hover:bg-amber-900/40 whitespace-nowrap"
                  >
                    Abrir Clientes
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Faixa Executiva de KPIs do CRM de Leads (clique para filtrar) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-left rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-3.5 hover:border-[#C9A86A]/75 transition-colors"
            >
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total de Leads</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {leadKpiMetrics.total}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {leadKpiMetrics.convertidosCount} fechado(s) / convertido(s)
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setView('lista');
                setStatusFilter('Novo');
                setSmartFilter('todos');
              }}
              className="text-left rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-3.5 hover:border-[#C9A86A]/75 transition-colors"
            >
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Novos sem 1º contato</p>
              <p className="text-xl font-bold text-[#0F3D91] dark:text-[#60A5FA] mt-0.5 tabular-nums">
                {leadKpiMetrics.novosCount}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Clique para filtrar fila de entrada
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('Todos');
                setSmartFilter('quente');
              }}
              className="text-left rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-3.5 hover:border-[#C9A86A]/75 transition-colors"
            >
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Temperatura Quente</p>
              <p className="text-xl font-bold text-[#8C6D14] dark:text-[#E5C77B] mt-0.5 tabular-nums">
                {leadKpiMetrics.quentesCount}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Alta intenção de contratação
              </p>
            </button>

            <button
              type="button"
              data-testid="leads-kpi-sla-btn"
              onClick={() => {
                setView('lista');
                setStatusFilter('Novo');
                setSmartFilter('sla_estourado');
              }}
              className="text-left rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-3.5 hover:border-[#C9A86A]/75 transition-colors"
            >
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">SLA 1º Contato (&gt; 2h)</p>
              <p
                className={`text-xl font-bold mt-0.5 tabular-nums ${
                  leadKpiMetrics.slaBreachedCount > 0
                    ? 'text-[#C82333] dark:text-red-400'
                    : 'text-[#1E7E34] dark:text-emerald-400'
                }`}
              >
                {leadKpiMetrics.slaBreachedCount}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {leadKpiMetrics.slaBreachedCount > 0 ? 'Priorize retorno imediato' : 'Todos dentro da meta'}
              </p>
            </button>
          </div>

          {/* Barra de Filtros Compacta em 1 Linha */}
          <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-3 space-y-2.5">
            <div className="flex flex-wrap 2xl:flex-nowrap items-center gap-2 min-w-0">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por nome, e-mail, WhatsApp, UTM ou visto..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-slate-50/70 dark:bg-[#111C30] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#C9A86A]"
                />
              </div>
              {view === 'lista' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filtrar por status do funil"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] text-xs bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100 shrink-0"
                >
                  <option value="Todos">Funil: Todos</option>
                  {FUNIL_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              )}
              <select
                value={smartFilter}
                onChange={(e) => setSmartFilter(e.target.value as typeof smartFilter)}
                aria-label="Filtrar por perfil do lead"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] text-xs bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100 shrink-0"
              >
                <option value="todos">Perfil: Todos</option>
                <option value="sla_estourado">SLA estourado (&gt; 2h sem 1º contato)</option>
                <option value="alta_urgente">Prioridade Alta / Urgente</option>
                <option value="quente">Temperatura Quente</option>
                <option value="com_familia">Com família / dependentes</option>
                <option value="com_docs_extras">Com docs extras (Apostila/Tradução)</option>
                <option value="confianca_baixa">Confiança Baixa</option>
                <option value="revisar_consultor">Solicitou consultor</option>
                <option value="abandonados">Abandonados / Em andamento</option>
              </select>
              <select
                value={convertModality}
                onChange={(e) => setConvertModality(e.target.value as PaidConsultancyModality)}
                aria-label="Modalidade padrão ao converter lead"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] text-xs bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100 font-medium shrink-0"
              >
                <option value="completa">Conv.: Completa</option>
                <option value="orientativa">Conv.: Orientativa</option>
              </select>
              {messageTemplates.length > 0 && (
                <select
                  value={selectedTplId}
                  onChange={(e) => setSelectedTplId(e.target.value)}
                  aria-label="Selecionar modelo de mensagem"
                  className="max-w-[190px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] text-xs bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100 truncate shrink-0"
                >
                  {messageTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      Msg: {t.titulo}
                    </option>
                  ))}
                </select>
              )}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-slate-50 dark:bg-[#142034] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2E47] whitespace-nowrap shrink-0"
                >
                  Limpar
                </button>
              )}
            </div>

            {selectedLeadIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200 dark:border-[#1E2E47] text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {selectedLeadIds.length} lead(s) selecionado(s)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5">
                    <select
                      value={bulkStatusTarget}
                      onChange={(e) => setBulkStatusTarget(e.target.value as Lead['statusFunil'] | '')}
                      aria-label="Mover selecionados para etapa do funil"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#111C30] text-xs text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Mover funil para...</option>
                      {FUNIL_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busyAction || !bulkStatusTarget}
                      onClick={() => void handleBulkStatusUpdate()}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#263652] bg-white dark:bg-[#142034] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#1E2E47] disabled:opacity-40 whitespace-nowrap"
                    >
                      Aplicar
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleRecalculateSelected()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-white font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
                    style={{ backgroundColor: 'var(--color-primary)' }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Recalcular com regras {activeRules.versao}
                  </button>
                </div>
              </div>
            )}
          </div>

          {view === 'lista' ? (
            <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl overflow-x-auto max-w-full">
              {filtered.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">Nenhum lead encontrado.</div>
              ) : (
                <table className="w-full min-w-[960px] text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/70">
                      <th className="py-3 px-3">
                        <input
                          type="checkbox"
                          aria-label="Selecionar todos"
                          checked={filtered.length > 0 && filtered.every((l) => selectedLeadIds.includes(l.id))}
                          onChange={(e) =>
                            setSelectedLeadIds(e.target.checked ? filtered.map((l) => l.id) : [])
                          }
                        />
                      </th>
                      <th className="py-3 px-3 font-semibold">Lead &amp; Origem</th>
                      <th className="py-3 px-3 font-semibold">Subcategoria sugerida</th>
                      <th className="py-3 px-3 font-semibold">Nota / Confiança</th>
                      <th className="py-3 px-3 font-semibold">Prioridade / Funil</th>
                      <th className="py-3 px-3 font-semibold">Data</th>
                      <th className="py-3 px-3 font-semibold text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filtered.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-3">
                          <input
                            type="checkbox"
                            aria-label={`Selecionar ${l.nome}`}
                            checked={selectedLeadIds.includes(l.id)}
                            onChange={() => toggleSelect(l.id)}
                          />
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingLead(l)}
                              className="font-semibold text-[#0B1F33] dark:text-slate-100 hover:text-[#8C6D14] dark:hover:text-[#E5C76B] hover:underline text-left"
                            >
                              {l.nome}
                            </button>
                            {l.statusConclusao && l.statusConclusao !== 'Concluído' && (
                              <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                · {l.statusConclusao} (Et. {l.etapaAtual || 1})
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
                            {l.email} · {l.whatsapp} · {l.origem}
                            {l.utmCampaign ? ` · UTM: ${l.utmCampaign}` : ''}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 dark:text-slate-300">
                          <p>{l.subcategoriaSugerida || l.interesse || '—'}</p>
                          {(() => {
                            const intel = summarizeLeadDiagnosticIntelligence(l);
                            return intel.compactSignals.length > 0 ? (
                              <p className="text-[11px] font-medium text-[#0F3D91] dark:text-[#60A5FA] mt-0.5 tabular-nums">
                                {intel.compactSignals.join(' · ')}
                              </p>
                            ) : null;
                          })()}
                          {l.versaoRegras && <p className="text-[11px] text-slate-400 dark:text-slate-500">Regras {l.versaoRegras}</p>}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                            {typeof l.notaViabilidade === 'number' ? `${l.notaViabilidade}/100` : '—'}
                          </p>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {l.confianca ? `Conf. ${l.confianca}` : '—'}
                            </span>
                            <InlineStatusSelect
                              value={l.temperatura || 'Morno'}
                              options={[
                                { value: 'Quente', label: 'Quente' },
                                { value: 'Morno', label: 'Morno' },
                                { value: 'Frio', label: 'Frio' },
                              ]}
                              tone={
                                l.temperatura === 'Quente'
                                  ? 'danger'
                                  : l.temperatura === 'Morno'
                                    ? 'warning'
                                    : 'neutral'
                              }
                              saving={inlineSavingLeadId === l.id}
                              ariaLabel={`Temperatura de ${l.nome}`}
                              onChange={(val) =>
                                void handleInlineFieldChange(l, {
                                  temperatura: val as Lead['temperatura'],
                                })
                              }
                            />
                          </div>
                        </td>
                        <td className="py-3 px-3 space-y-1.5">
                          <InlineStatusSelect
                            value={l.statusFunil}
                            options={LEAD_STATUS_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                            tone={
                              l.statusFunil === 'Fechado'
                                ? 'success'
                                : l.statusFunil === 'Perdido'
                                  ? 'danger'
                                  : l.statusFunil === 'Orçamento Enviado' || l.statusFunil === 'Diagnóstico Agendado'
                                    ? 'info'
                                    : 'neutral'
                            }
                            saving={inlineSavingLeadId === l.id}
                            ariaLabel={`Status no funil de ${l.nome}`}
                            onChange={(val) =>
                              void handleInlineFieldChange(l, {
                                statusFunil: val as Lead['statusFunil'],
                              })
                            }
                          />
                          <div>
                            <InlineStatusSelect
                              value={l.prioridade}
                              options={PRIORIDADE_OPTIONS.map((o) => ({ value: o.value, label: `Prior.: ${o.label}` }))}
                              tone={
                                l.prioridade === 'Urgente'
                                  ? 'danger'
                                  : l.prioridade === 'Alta'
                                    ? 'warning'
                                    : 'neutral'
                              }
                              saving={inlineSavingLeadId === l.id}
                              ariaLabel={`Prioridade de ${l.nome}`}
                              onChange={(val) =>
                                void handleInlineFieldChange(l, {
                                  prioridade: val as Lead['prioridade'],
                                })
                              }
                            />
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">{formatDateBR(l.createdAt)}</td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {l.respostasTriagem && (
                              <button
                                type="button"
                                onClick={() => openInspectModal(l)}
                                title="Analisar diagnóstico e simular cenário E se"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Analisar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleSendTemplate(l)}
                              title="Usar modelo no WhatsApp"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E7E34] text-white text-xs font-medium whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              WhatsApp
                            </button>
                            {l.convertedCaseId && hasActiveLinkedClient(l, clients) ? (
                              <button
                                type="button"
                                onClick={() => onOpenCase(l.convertedCaseId!)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                              >
                                Ver Caso
                              </button>
                            ) : (role === 'admin' || role === 'consultor') && (
                              <button
                                type="button"
                                disabled={convertingId === l.id}
                                onClick={() => {
                                  if (onOpenConvertWizard) {
                                    onOpenConvertWizard(l);
                                  } else {
                                    void handleConvert(l);
                                  }
                                }}
                                title={
                                  l.statusFunil === 'Fechado'
                                    ? 'Criar ficha em Clientes e Processo para este lead fechado'
                                    : 'Abrir assistente de cadastro do cliente e processo'
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-white text-xs font-semibold whitespace-nowrap"
                                style={{ backgroundColor: 'var(--color-primary)' }}
                              >
                                <ArrowRightCircle className="w-3.5 h-3.5" />
                                {convertingId === l.id
                                  ? 'Convertendo...'
                                  : l.statusFunil === 'Fechado'
                                    ? 'Criar Cliente'
                                    : 'Converter'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingLead(l)}
                              aria-label={`Abrir gaveta de edição de ${l.nome}`}
                              title="Editar lead na gaveta lateral"
                              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {canDeleteLead && (
                              <button
                                type="button"
                                onClick={() => requestDeleteLead(l)}
                                aria-label={`Excluir ${l.nome}`}
                                title={`Excluir lead ${l.nome}`}
                                className="p-1.5 rounded-lg border border-red-200 dark:border-red-800/70 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            <PainelLeadsKanban
              leads={filtered}
              clients={clients}
              role={role}
              selectedLeadIds={selectedLeadIds}
              convertingId={convertingId}
              movingLeadId={movingLeadId}
              hasActiveFilters={hasActiveFilters}
              onClearFilters={handleClearFilters}
              onToggleSelect={toggleSelect}
              onMoveStage={handleMoveLeadStage}
              onQuickUpdateLead={handleQuickUpdateLead}
              onInspectLead={openInspectModal}
              onEditLead={setEditingLead}
              onDeleteLead={canDeleteLead ? requestDeleteLead : undefined}
              onSendWhatsApp={handleSendTemplate}
              onConvertLead={async (targetLead) => {
                if (onOpenConvertWizard) {
                  onOpenConvertWizard(targetLead);
                  return;
                }
                await handleConvert(targetLead);
              }}
              onOpenCase={onOpenCase}
            />
          )}
        </>
      )}

      {/* Modal de Análise Completa & Simulador "E se" */}
      {inspectingLead && inspectedResult && inspectingLead.respostasTriagem && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 flex items-start justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
          <div className="bg-[var(--color-bg)] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-6xl w-full p-5 sm:p-8 my-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Activity className="w-5 h-5 shrink-0 text-[var(--color-primary)] dark:text-sky-400" />
                  <span className="break-words">Diagnóstico Completo — {inspectingLead.nome}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
                  {inspectingLead.email} · {inspectingLead.whatsapp} · Versão {inspectingLead.versaoRegras || activeRules.versao}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExportLeadLgpd(inspectingLead)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  Exportar LGPD (JSON)
                </button>
                <button
                  type="button"
                  onClick={() => setInspectingLead(null)}
                  aria-label="Fechar análise"
                  className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <DiagnosticReportView
              mode="consultant"
              result={inspectedResult}
              answers={inspectingLead.respostasTriagem}
              empresa={empresa}
              hideCosts={role === 'assistente'}
              savedLeadId={inspectingLead.id}
              aiDraft={aiDraft}
              aiLoading={aiLoading}
              aiProgress={aiProgress}
              aiError={aiError}
              onRefineAi={() => void handleRefineInspectAi()}
              onUpdateAiDraft={(next) => {
                setAiDraft(next);
                if (inspectingLead) saveAiDraftCache(`diagnostico_lead_${inspectingLead.id}`, next);
              }}
              onOpenLaw={() => setLawModalOpen(true)}
              onLogWhatsApp={async (assunto, msg) => {
                await onLogWhatsApp(inspectingLead.convertedClientId, inspectingLead.convertedCaseId, assunto, msg);
              }}
              whatIfAnswers={whatIfAnswers}
              whatIfComparison={whatIfComparison}
              onChangeWhatIf={setWhatIfAnswers}
              onResetWhatIf={() =>
                setWhatIfAnswers(inspectingLead.respostasTriagem ? { ...inspectingLead.respostasTriagem } : null)
              }
              leadHistory={inspectingLead.historicoResultados}
            />
          </div>
        </div>
      )}

      {lawModalOpen && inspectedResult && (
        <LegalBaseModal open={lawModalOpen} onClose={() => setLawModalOpen(false)} sources={inspectedResult.fontesLegais} />
      )}

      {/* Gaveta Lateral Rápida para Visualizar & Editar Lead sem sair da lista */}
      <LeadQuickDrawer
        lead={editingLead}
        clients={clients}
        onClose={() => setEditingLead(null)}
        role={role}
        staffUsers={staffUsers}
        onRefresh={onRefresh}
        companyName={empresa.nome_empresa}
        onSendCadenceScript={handleSendCadenceScript}
        onConvertLead={handleConvert}
        onInspectLead={(targetLead) => {
          setEditingLead(null);
          openInspectModal(targetLead);
        }}
        onOpenConvertWizard={(targetLead) => {
          setEditingLead(null);
          if (onOpenConvertWizard) {
            onOpenConvertWizard(targetLead);
          } else {
            void handleConvert(targetLead);
          }
        }}
      />

      <ConfirmActionModal
        open={Boolean(deleteTargetLead)}
        title="Excluir lead permanentemente"
        description={
          deleteTargetLead
            ? `Tem certeza que deseja excluir o lead "${deleteTargetLead.nome}" (${deleteTargetLead.email})? A exclusão é registrada na subcoleção de auditoria e atende solicitações LGPD.`
            : ''
        }
        confirmLabel="Excluir lead"
        tone="danger"
        onClose={() => {
          if (!deletingLead) setDeleteTargetLead(null);
        }}
        onConfirm={confirmDeleteLead}
      />
    </div>
  );
};
