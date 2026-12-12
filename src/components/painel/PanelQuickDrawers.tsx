import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  FileCheck2,
  FolderOpen,
  MessageSquare,
  Save,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import type {
  Case,
  CaseDocument,
  Client,
  CommunicationLog,
  Deadline,
  Dependent,
  GeneratedDocument,
  Lead,
  PaidConsultancyModality,
  Task,
  UserProfile,
  UserRole,
  ViabilityAssessment,
  VisaCategory,
} from '../../types/domain';
import {
  saveDocumentAudited,
  setClientPortalAccessAudited,
} from '../../services/firestoreService';
import { PIPELINE_STAGES } from '../../data/seeds';
import { formatDateBR, buildWhatsAppUrl, openExternalSafe } from '../../utils/formatters';
import { CONSULTANCY_PLANS, normalizePaidModality } from '../../utils/portalAccess';
import {
  buildClientPortalInviteMessage,
  classifyClientEmailProvider,
  describeClientPortalLinkState,
} from '../../utils/clientEmailAuth';
import {
  buildLeadFollowUpCadence,
  type LeadFollowUpScript,
} from '../../utils/nextLevelUpgradesEngine';
import {
  buildUpdatedCaseFromDrawer,
  buildUpdatedClientFromDrawer,
  summarizeCaseDocuments,
} from '../../utils/panelDrawerHelpers';
import {
  buildCaseWhatsAppSummary,
  evaluateCaseProcessState,
} from '../../utils/caseProcessPlaybook';
import {
  MACRO_FUNNEL_STAGES,
  resolveTargetPipelineStep,
} from '../../utils/funnelModel';
import { summarizeQuickDrawerSecondaryState } from '../../utils/staffProcessFlow';
import {
  CIDADES_UF_OPTIONS,
  DESPACHOS_SERMIG_PRESETS,
  ESCOLARIDADES_OPTIONS,
  ESTADOS_CIVIS_OPTIONS,
  IDIOMAS_OPTIONS,
  LEAD_STATUS_OPTIONS,
  MOTIVOS_PERDA_LEAD_OPTIONS,
  NACIONALIDADES_OPTIONS,
  OBJETIVOS_CHILE_OPTIONS,
  ORIGENS_RENDA_OPTIONS,
  PRIORIDADE_OPTIONS,
  PROFISSOES_OPTIONS,
  STATUS_DOCUMENTO_OPTIONS,
  STATUS_SERMIG_OPTIONS,
  TIPO_SERVICO_OPTIONS,
} from '../../utils/panelFieldCatalog';
import {
  InlineStatusSelect,
  QuickPresetInput,
  SelectableChipsField,
  SlideOverDrawer,
  SmartCombobox,
} from './SmartFieldControls';
import { SafeDateInput } from '../shared/SafeDateInput';
import { summarizeLeadDiagnosticIntelligence } from '../../utils/diagnosticWorkflowHelpers';
import { DependentManagerSection } from '../shared/DependentManagerSection';
import { ExtraDocumentsLegalizationSection } from '../shared/ExtraDocumentsLegalizationSection';
import { normalizeDateInputValue } from '../../utils/dateUtils';
import { hasActiveLinkedClient, shouldAutoConvertOnStageChange } from '../../utils/leadConversionHelpers';

/* -------------------------------------------------------------------------- */
/* 1. LEAD QUICK DRAWER                                                       */
/* -------------------------------------------------------------------------- */

export interface LeadQuickDrawerProps {
  lead: Lead | null;
  clients?: Client[];
  onClose: () => void;
  role: UserRole;
  staffUsers: UserProfile[];
  onRefresh: () => Promise<void>;
  onOpenConvertWizard?: (lead: Lead) => void;
  onConvertLead?: (lead: Lead) => Promise<void>;
  onInspectLead?: (lead: Lead) => void;
  companyName?: string;
  onSendCadenceScript?: (lead: Lead, script: LeadFollowUpScript) => Promise<void>;
}

export const LeadQuickDrawer: React.FC<LeadQuickDrawerProps> = ({
  lead,
  clients = [],
  onClose,
  role,
  staffUsers,
  onRefresh,
  onOpenConvertWizard,
  onConvertLead,
  onInspectLead,
  companyName,
  onSendCadenceScript,
}) => {
  const [statusFunil, setStatusFunil] = useState<Lead['statusFunil']>('Novo');
  const [temperatura, setTemperatura] = useState<Lead['temperatura']>('Morno');
  const [prioridade, setPrioridade] = useState<Lead['prioridade']>('Média');
  const [responsavelId, setResponsavelId] = useState('');
  const [cidadeUf, setCidadeUf] = useState('');
  const [modalidadeInteresse, setModalidadeInteresse] = useState<PaidConsultancyModality | ''>('');
  const [motivoPerda, setMotivoPerda] = useState('');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [selectedCadenceId, setSelectedCadenceId] = useState<LeadFollowUpScript['id']>('d0_boas_vindas');
  const [copiedCadenceId, setCopiedCadenceId] = useState<string | null>(null);
  const [sendingCadence, setSendingCadence] = useState(false);

  const cadenceScripts = useMemo(
    () => (lead ? buildLeadFollowUpCadence(lead, companyName) : []),
    [lead, companyName],
  );

  const activeCadenceScript = useMemo(
    () => cadenceScripts.find((s) => s.id === selectedCadenceId) || cadenceScripts[0] || null,
    [cadenceScripts, selectedCadenceId],
  );

  const diagIntel = useMemo(
    () => (lead ? summarizeLeadDiagnosticIntelligence(lead) : null),
    [lead],
  );

  const initializedLeadIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!lead) {
      initializedLeadIdRef.current = null;
      return;
    }
    if (initializedLeadIdRef.current === lead.id) return;
    initializedLeadIdRef.current = lead.id;
    setStatusFunil(lead.statusFunil);
    setTemperatura(lead.temperatura || 'Morno');
    setPrioridade(lead.prioridade || 'Média');
    setResponsavelId(lead.responsavelId || '');
    setCidadeUf(lead.cidadeUf || '');
    setModalidadeInteresse(lead.modalidadeInteresse || '');
    setMotivoPerda(lead.motivoPerda || '');
    setNotas(lead.notas || '');
    setSavedNotice(false);
  }, [lead]);

  const staffOptions = useMemo(
    () => staffUsers.filter((u) => u.status === 'ativo').map((u) => ({ value: u.uid, label: u.nome })),
    [staffUsers],
  );

  const handleSave = async () => {
    if (!lead) return;
    setSaving(true);
    try {
      const updated: Lead = {
        ...lead,
        statusFunil,
        temperatura,
        prioridade,
        responsavelId: responsavelId || undefined,
        cidadeUf: cidadeUf || lead.cidadeUf,
        modalidadeInteresse: modalidadeInteresse || undefined,
        motivoPerda: statusFunil === 'Perdido' ? motivoPerda || undefined : undefined,
        notas: notas.trim() || undefined,
      };
      if (onConvertLead && shouldAutoConvertOnStageChange(lead, statusFunil, clients, role)) {
        await onConvertLead(updated);
        setSavedNotice(true);
        window.setTimeout(() => setSavedNotice(false), 2000);
        return;
      }
      await saveDocumentAudited(
        'leads',
        lead.id,
        updated as unknown as Record<string, unknown>,
        false,
        role,
        'lead_gaveta',
        lead,
      );
      await onRefresh();
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SlideOverDrawer
      open={Boolean(lead)}
      onClose={onClose}
      title={lead?.nome || 'Lead'}
      subtitle={
        lead
          ? `${lead.origem} · ${lead.subcategoriaSugerida || lead.interesse || 'Triagem'} · ${formatDateBR(lead.createdAt)}`
          : undefined
      }
      headerActions={
        lead?.whatsapp ? (
          <a
            href={buildWhatsAppUrl(
              lead.whatsapp,
              `Olá ${lead.nome}! Tudo bem? Aqui é da equipe D&M Integra Chile sobre seu diagnóstico migratório.`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 text-xs font-semibold whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            WhatsApp
          </a>
        ) : undefined
      }
      footer={
        lead ? (
          <div className="w-full flex items-center justify-between gap-2">
            <div>
              {onOpenConvertWizard && !hasActiveLinkedClient(lead, clients) && (role === 'admin' || role === 'consultor') && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenConvertWizard(lead);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0B1F33]/25 dark:border-[#E5C76B]/40 text-xs font-semibold text-[#0B1F33] dark:text-[#E5C76B] hover:bg-[#F4F1EA] dark:hover:bg-[#16304C]"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Converter via Assistente
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <Check className="w-3.5 h-3.5" /> Salvo
                </span>
              )}
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] text-xs font-semibold disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Salvando...' : 'Salvar Lead'}
              </button>
            </div>
          </div>
        ) : undefined
      }
    >
      {lead && (
        <>
          {/* Resumo de contato limpo */}
          <div className="grid grid-cols-2 gap-3 pb-4 border-b border-[#ECE6DA] dark:border-[#1C324B] text-xs">
            <div>
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">E-mail</p>
              <p className="font-medium text-[#0B1F33] dark:text-slate-100 truncate">{lead.email || '—'}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">WhatsApp</p>
              <p className="font-mono tabular-nums text-[#0B1F33] dark:text-slate-100">{lead.whatsapp || '—'}</p>
            </div>
            {typeof lead.notaViabilidade === 'number' && (
              <div>
                <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Viabilidade</p>
                <p className="font-mono font-bold tabular-nums text-[#0B1F33] dark:text-slate-100">
                  {lead.notaViabilidade}/100 · {lead.confianca || 'Média'}
                </p>
              </div>
            )}
            <div>
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Rota sugerida</p>
              <p className="font-medium text-[#0B1F33] dark:text-slate-100 truncate">
                {lead.subcategoriaSugerida || lead.interesse || 'A definir'}
              </p>
            </div>
          </div>

          {/* Raio-X do Diagnóstico (Triagem, Dependentes, Docs Extras & Riscos) */}
          {diagIntel?.hasDiagnostic && (
            <div
              data-testid="lead-drawer-diagnostic-xray"
              className="rounded-xl border border-[#DDD6C7] dark:border-[#1E3652] bg-[#FAF9F6] dark:bg-[#0B192B] p-3.5 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-[#0B1F33] dark:text-slate-100">
                  Raio-X do Diagnóstico
                </p>
                {onInspectLead && lead.respostasTriagem && (
                  <button
                    type="button"
                    data-testid="lead-drawer-open-diagnostic-btn"
                    onClick={() => onInspectLead(lead)}
                    className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
                  >
                    Abrir diagnóstico completo
                  </button>
                )}
              </div>

              <p className="text-[11px] text-[#4A5A6D] dark:text-slate-300 leading-relaxed">
                Localização: <strong className="text-[#0B1F33] dark:text-slate-100">{diagIntel.localizacaoLabel}</strong>
                {' · '}Objetivo: <strong className="text-[#0B1F33] dark:text-slate-100">{diagIntel.objetivoLabel}</strong>
                {lead.respostasTriagem?.estadoCivilTitular ? (
                  <>
                    {' · '}Estado civil:{' '}
                    <strong className="text-[#0B1F33] dark:text-slate-100">
                      {lead.respostasTriagem.estadoCivilTitular}
                    </strong>
                  </>
                ) : null}
                {lead.respostasTriagem?.dataNascimentoTitular ? (
                  <>
                    {' · '}Nasc.:{' '}
                    <strong className="font-mono tabular-nums text-[#0B1F33] dark:text-slate-100">
                      {formatDateBR(lead.respostasTriagem.dataNascimentoTitular)}
                    </strong>
                  </>
                ) : null}
              </p>

              {(Boolean(lead.respostasTriagem?.diasTuristaNoChile) ||
                lead.respostasTriagem?.profissaoRegulamentada === true) && (
                <p className="text-[11px] text-[#4A5A6D] dark:text-slate-300 leading-relaxed pt-1 border-t border-[#ECE6DA] dark:border-[#1C324B] tabular-nums">
                  {lead.respostasTriagem?.diasTuristaNoChile && (
                    <>
                      Turista no Chile:{' '}
                      <strong className="text-[#0B1F33] dark:text-slate-100">
                        {lead.respostasTriagem.diasTuristaNoChile === 'ate_74'
                          ? 'Até 74 dias'
                          : lead.respostasTriagem.diasTuristaNoChile === 'entre_75_90'
                            ? '75 a 90 dias'
                            : lead.respostasTriagem.diasTuristaNoChile === 'entre_91_180'
                              ? '91 a 180 dias'
                              : lead.respostasTriagem.diasTuristaNoChile === 'mais_180'
                                ? 'Mais de 180 dias'
                                : lead.respostasTriagem.diasTuristaNoChile}
                        {lead.respostasTriagem.jaProrrogouTurismo ? ' (já prorrogou)' : ''}
                      </strong>
                    </>
                  )}
                  {Boolean(lead.respostasTriagem?.diasTuristaNoChile) &&
                    lead.respostasTriagem?.profissaoRegulamentada === true &&
                    ' · '}
                  {lead.respostasTriagem?.profissaoRegulamentada === true && (
                    <strong className="text-amber-800 dark:text-amber-300">
                      Profissão regulamentada (revalidação D.F.L. 3/2006 / EUNACOM)
                    </strong>
                  )}
                </p>
              )}

              {diagIntel.dependentsCount > 0 && (
                <div className="pt-1.5 border-t border-[#ECE6DA] dark:border-[#1C324B] space-y-1">
                  <p className="text-[11px] font-semibold text-[#0B1F33] dark:text-slate-200 tabular-nums">
                    Família / Dependentes ({diagIntel.dependentsCount})
                    {diagIntel.minorsCount > 0 ? ` · ${diagIntel.minorsCount} menor(es) < 18` : ''}
                    {diagIntel.youngAdults18to24Count > 0 ? ` · ${diagIntel.youngAdults18to24Count} entre 18–24a` : ''}
                  </p>
                  {diagIntel.dependentsDetail.length > 0 && (
                    <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400">
                      {diagIntel.dependentsDetail
                        .map((d) => `${d.nome} (${d.parentesco}${d.idade !== null ? `, ${d.idade}a` : ', sem data nasc.'})`)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              )}

              {diagIntel.extraDocsCount > 0 && (
                <div className="pt-1.5 border-t border-[#ECE6DA] dark:border-[#1C324B]">
                  <p className="text-[11px] text-[#4A5A6D] dark:text-slate-300 tabular-nums">
                    <strong className="text-[#0B1F33] dark:text-slate-100">
                      {diagIntel.extraDocsCount} documento(s) extra(s)
                    </strong>
                    {diagIntel.extraDocsApostilaCount > 0
                      ? ` (${diagIntel.extraDocsApostilaCount} com Apostila obrigatória)`
                      : ''}
                    {diagIntel.extraDocsNames.length > 0
                      ? `: ${diagIntel.extraDocsNames.slice(0, 4).join(', ')}${diagIntel.extraDocsNames.length > 4 ? '…' : ''}`
                      : ''}
                  </p>
                </div>
              )}

              {diagIntel.thirdCountryResidency && (
                <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300 pt-1 border-t border-[#ECE6DA] dark:border-[#1C324B]">
                  Morou em 3º país nos últimos 5 anos: {diagIntel.thirdCountryNames || 'Confirmar país (antecedentes)'}
                </p>
              )}

              {(diagIntel.riskFlags.length > 0 || diagIntel.consultantReviewItems.length > 0) && (
                <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300 pt-1 border-t border-[#ECE6DA] dark:border-[#1C324B]">
                  Atenção consultor: {[...diagIntel.riskFlags, ...diagIntel.consultantReviewItems].slice(0, 3).join(' · ')}
                </p>
              )}
            </div>
          )}

          <SelectableChipsField
            label="Estágio no Funil"
            value={statusFunil}
            onChange={(v) => setStatusFunil(v as Lead['statusFunil'])}
            options={LEAD_STATUS_OPTIONS}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectableChipsField
              label="Temperatura"
              value={temperatura || 'Morno'}
              onChange={(v) => setTemperatura(v as Lead['temperatura'])}
              options={[
                { value: 'Quente', label: 'Quente' },
                { value: 'Morno', label: 'Morno' },
                { value: 'Frio', label: 'Frio' },
              ]}
            />
            <SelectableChipsField
              label="Prioridade"
              value={prioridade}
              onChange={(v) => setPrioridade(v as Lead['prioridade'])}
              options={PRIORIDADE_OPTIONS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <SmartCombobox
              label="Consultor responsável"
              value={responsavelId}
              onChange={setResponsavelId}
              options={staffOptions}
              allowCustom={false}
              placeholder="Atribuir responsável..."
            />
            <SmartCombobox
              label="Cidade / Estado"
              value={cidadeUf}
              onChange={setCidadeUf}
              options={CIDADES_UF_OPTIONS}
              placeholder="Selecionar cidade..."
            />
          </div>

          <SelectableChipsField
            label="Modalidade de interesse"
            value={modalidadeInteresse}
            onChange={(v) => setModalidadeInteresse(v as PaidConsultancyModality)}
            options={[
              { value: 'completa', label: 'Consultoria Completa' },
              { value: 'orientativa', label: 'Consultoria Orientativa' },
            ]}
          />

          {statusFunil === 'Perdido' && (
            <SelectableChipsField
              label="Motivo da perda"
              value={motivoPerda}
              onChange={setMotivoPerda}
              options={MOTIVOS_PERDA_LEAD_OPTIONS}
              allowCustom
              customPlaceholder="Outro motivo de perda..."
            />
          )}

          <QuickPresetInput
            label="Anotações comerciais"
            multiline
            rows={3}
            value={notas}
            onChange={setNotas}
            placeholder="Registre observações rápidas do atendimento..."
            presets={[
              { value: 'Primeiro contato realizado via WhatsApp — aguardando retorno do cliente.', label: '1º contato enviado' },
              { value: 'Orçamento oficial enviado com opções Orientativa e Completa.', label: 'Orçamento enviado' },
              { value: 'Cliente interessado em iniciar protocolo Mercosul nos próximos 30 dias.', label: 'Início em 30 dias' },
              { value: 'Solicitou retorno após organizar passaporte e certidões.', label: 'Aguardando passaporte' },
            ]}
          />

          {/* Central de Cadência Comercial WhatsApp (D+0 · D+1 · D+3 · D+7 · D+14) */}
          {activeCadenceScript && (
            <div className="pt-4 border-t border-[#ECE6DA] dark:border-[#1C324B] space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100">
                    Cadência Comercial WhatsApp
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Scripts personalizados por etapa de acompanhamento (registra histórico automaticamente)
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Etapas da cadência comercial">
                {cadenceScripts.map((script) => {
                  const active = script.id === activeCadenceScript.id;
                  return (
                    <button
                      key={script.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedCadenceId(script.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                        active
                          ? 'bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] border-[#0B1F33] dark:border-[#E5C76B]'
                          : 'bg-white dark:bg-[#0D1422] text-slate-700 dark:text-slate-300 border-[#DDD6C7] dark:border-[#2C3F5E] hover:bg-[#FAF9F6] dark:hover:bg-[#162238]'
                      }`}
                    >
                      {script.dayLabel}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-[#ECE6DA] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#111C30] p-3.5 space-y-2.5">
                <div>
                  <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100">
                    {activeCadenceScript.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Objetivo: {activeCadenceScript.goal}
                  </p>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line bg-white dark:bg-[#0D1422] border border-[#ECE6DA] dark:border-[#1E2E47] rounded-lg p-3">
                  {activeCadenceScript.message}
                </p>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(activeCadenceScript.message);
                      setCopiedCadenceId(activeCadenceScript.id);
                      window.setTimeout(() => setCopiedCadenceId(null), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238]"
                  >
                    {copiedCadenceId === activeCadenceScript.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Texto copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copiar texto
                      </>
                    )}
                  </button>
                  {lead.whatsapp && (
                    <button
                      type="button"
                      disabled={sendingCadence}
                      onClick={async () => {
                        setSendingCadence(true);
                        try {
                          if (onSendCadenceScript) {
                            await onSendCadenceScript(lead, activeCadenceScript);
                          } else {
                            openExternalSafe(buildWhatsAppUrl(lead.whatsapp, activeCadenceScript.message));
                          }
                        } finally {
                          setSendingCadence(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E7E34] hover:bg-[#17662A] text-white text-xs font-semibold disabled:opacity-60"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      {sendingCadence ? 'Abrindo...' : 'Enviar no WhatsApp'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </SlideOverDrawer>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. CLIENT QUICK DRAWER                                                     */
/* -------------------------------------------------------------------------- */

export interface ClientQuickDrawerProps {
  client: Client | null;
  onClose: () => void;
  role: UserRole;
  dependents: Dependent[];
  cases: Case[];
  caseDocuments?: CaseDocument[];
  onRefresh: () => Promise<void>;
  onOpenCase: (caseId: string) => void;
  onOpenCaseInDrawer?: (caseId: string) => void;
}

export const ClientQuickDrawer: React.FC<ClientQuickDrawerProps> = ({
  client,
  onClose,
  role,
  dependents,
  cases,
  caseDocuments = [],
  onRefresh,
  onOpenCase,
  onOpenCaseInDrawer,
}) => {
  const [tab, setTab] = useState<'perfil' | 'dependentes' | 'docs_extras' | 'processos' | 'portal'>('perfil');
  const [form, setForm] = useState<Partial<Client>>({});
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const initializedClientIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!client) {
      initializedClientIdRef.current = null;
      return;
    }
    if (initializedClientIdRef.current === client.id) return;
    initializedClientIdRef.current = client.id;
    setForm({
      ...client,
      dataNascimento: normalizeDateInputValue(client.dataNascimento),
      passaporte: {
        ...(client.passaporte || {}),
        emissao: normalizeDateInputValue(client.passaporte?.emissao),
        validade: normalizeDateInputValue(client.passaporte?.validade),
      },
    });
    setTab('perfil');
    setSavedNotice(false);
  }, [client]);

  const clientDeps = useMemo(
    () => (client ? dependents.filter((d) => d.clientId === client.id) : []),
    [client, dependents],
  );
  const clientCases = useMemo(
    () => (client ? cases.filter((c) => c.clientId === client.id && !c.arquivado) : []),
    [client, cases],
  );

  const [copiedInvite, setCopiedInvite] = useState(false);

  const handleSaveProfile = async () => {
    if (!client) return;
    setSaving(true);
    try {
      const updated = buildUpdatedClientFromDrawer(client, form);
      const normalizedEmail = (updated.email || '').trim().toLowerCase();
      const normalizedUpdated: Client = { ...updated, email: normalizedEmail };
      await saveDocumentAudited(
        'clients',
        client.id,
        normalizedUpdated as unknown as Record<string, unknown>,
        false,
        role,
        'cliente_gaveta',
        client,
      );
      const emailChanged = normalizedEmail !== (client.email || '').trim().toLowerCase();
      if (emailChanged && (role === 'admin' || role === 'consultor')) {
        const res = await setClientPortalAccessAudited({
          client: normalizedUpdated,
          portalLiberado: Boolean(normalizedUpdated.portalLiberado),
          modalidadeConsultoria: normalizePaidModality(normalizedUpdated.modalidadeConsultoria),
          role,
        });
        setForm(res.updatedClient);
      }
      await onRefresh();
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePortal = async (nextPortal: boolean, nextModality?: PaidConsultancyModality) => {
    if (!client) return;
    setSaving(true);
    try {
      await setClientPortalAccessAudited({
        client,
        portalLiberado: nextPortal,
        modalidadeConsultoria: nextModality || form.modalidadeConsultoria || 'completa',
        role,
      });
      await onRefresh();
      setForm((prev) => ({
        ...prev,
        portalLiberado: nextPortal,
        statusAcessoPortal: nextPortal ? 'Liberado' : 'Não solicitado',
        modalidadeConsultoria: nextModality || prev.modalidadeConsultoria || 'completa',
      }));
    } finally {
      setSaving(false);
    }
  };

  const clientCaseDocs = useMemo(
    () => (client ? caseDocuments.filter((d) => d.clientId === client.id) : []),
    [client, caseDocuments],
  );

  return (
    <SlideOverDrawer
      open={Boolean(client)}
      onClose={onClose}
      widthClass="max-w-2xl"
      title={client?.nomeCompleto || 'Cliente'}
      subtitle={
        client
          ? [client.email, client.whatsapp, client.cpf ? `CPF ${client.cpf}` : '']
              .filter((part) => Boolean(part && String(part).trim()))
              .join(' · ') || undefined
          : undefined
      }
      footer={
        tab === 'perfil' && client ? (
          <div className="flex items-center gap-2">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" /> Alterações salvas
              </span>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveProfile()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] text-xs font-semibold disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Salvando...' : 'Salvar Perfil'}
            </button>
          </div>
        ) : undefined
      }
    >
      {client && (
        <>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F4F1EA] dark:bg-[#11263D] w-fit max-w-full overflow-x-auto">
            {[
              { id: 'perfil' as const, label: 'Perfil' },
              { id: 'dependentes' as const, label: `Dependentes (${clientDeps.length})` },
              {
                id: 'docs_extras' as const,
                label: `Docs & Apostila (${(client.documentosExtrasPlanejados || []).length})`,
              },
              { id: 'processos' as const, label: `Processos (${clientCases.length})` },
              { id: 'portal' as const, label: 'Portal & Acesso' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  tab === t.id
                    ? 'bg-white dark:bg-[#0D1E31] text-[#0B1F33] dark:text-white shadow-xs'
                    : 'text-[#4A5A6D] dark:text-slate-300 hover:text-[#0B1F33] dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'perfil' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    Nome completo
                  </label>
                  <input
                    type="text"
                    value={form.nomeCompleto || ''}
                    onChange={(e) => setForm((p) => ({ ...p, nomeCompleto: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    E-mail de acesso ao Portal
                  </label>
                  <input
                    type="email"
                    value={form.email || ''}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="Gmail, Outlook, Hotmail, iCloud ou corporativo"
                    className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100"
                  />
                  {(() => {
                    const providerInfo = classifyClientEmailProvider(form.email);
                    return (
                      <p
                        className={`text-[10px] leading-snug ${
                          providerInfo.isValid && !providerInfo.isGoogleDomain
                            ? 'text-[#8C6D14] dark:text-[#E5C77B]'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {providerInfo.adminHint}
                      </p>
                    );
                  })()}
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    WhatsApp
                  </label>
                  <input
                    type="text"
                    value={form.whatsapp || ''}
                    onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    CPF
                  </label>
                  <input
                    type="text"
                    value={form.cpf || ''}
                    onChange={(e) => setForm((p) => ({ ...p, cpf: e.target.value }))}
                    placeholder="000.000.000-00"
                    className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    Data de nascimento
                  </label>
                  <SafeDateInput
                    data-testid="quick-drawer-client-birth-date"
                    value={form.dataNascimento || ''}
                    onChange={(val) => setForm((p) => ({ ...p, dataNascimento: val }))}
                    className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
                  />
                </div>
                <SmartCombobox
                  label="Nacionalidade"
                  value={form.nacionalidade || ''}
                  onChange={(v) => setForm((p) => ({ ...p, nacionalidade: v }))}
                  options={NACIONALIDADES_OPTIONS}
                />
                <SmartCombobox
                  label="Cidade / Endereço"
                  value={form.enderecoCompleto || ''}
                  onChange={(v) => setForm((p) => ({ ...p, enderecoCompleto: v }))}
                  options={CIDADES_UF_OPTIONS}
                />
                <SmartCombobox
                  label="Profissão"
                  value={form.profissao || ''}
                  onChange={(v) => setForm((p) => ({ ...p, profissao: v }))}
                  options={PROFISSOES_OPTIONS}
                />
                <SmartCombobox
                  label="Escolaridade"
                  value={form.escolaridade || ''}
                  onChange={(v) => setForm((p) => ({ ...p, escolaridade: v }))}
                  options={ESCOLARIDADES_OPTIONS}
                  allowCustom={false}
                />
                <SmartCombobox
                  label="Origem de Renda"
                  value={form.origemRenda || ''}
                  onChange={(v) => setForm((p) => ({ ...p, origemRenda: v }))}
                  options={ORIGENS_RENDA_OPTIONS}
                />
                <SmartCombobox
                  label="Idiomas"
                  value={form.idiomas || ''}
                  onChange={(v) => setForm((p) => ({ ...p, idiomas: v }))}
                  options={IDIOMAS_OPTIONS}
                />
                <div className="sm:col-span-2">
                  <SmartCombobox
                    label="Objetivo no Chile"
                    value={form.objetivoChile || ''}
                    onChange={(v) => setForm((p) => ({ ...p, objetivoChile: v }))}
                    options={OBJETIVOS_CHILE_OPTIONS}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    Passaporte Nº
                  </label>
                  <input
                    type="text"
                    value={form.passaporte?.numero || ''}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        passaporte: { ...(p.passaporte || {}), numero: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    Validade do Passaporte
                  </label>
                  <SafeDateInput
                    data-testid="quick-drawer-client-passport-validade"
                    value={form.passaporte?.validade || ''}
                    onChange={(val) =>
                      setForm((p) => ({
                        ...p,
                        passaporte: { ...(p.passaporte || {}), validade: val },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
                  />
                </div>
              </div>

              <SelectableChipsField
                label="Estado civil"
                value={form.estadoCivil || ''}
                onChange={(v) => setForm((p) => ({ ...p, estadoCivil: v }))}
                options={ESTADOS_CIVIS_OPTIONS}
              />

              <SelectableChipsField
                label="Preferência de contato"
                value={form.preferenciaContato || 'WhatsApp'}
                onChange={(v) => setForm((p) => ({ ...p, preferenciaContato: v as Client['preferenciaContato'] }))}
                options={[
                  { value: 'WhatsApp', label: 'WhatsApp' },
                  { value: 'E-mail', label: 'E-mail' },
                  { value: 'Ligação', label: 'Ligação' },
                ]}
              />

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                  Observações internas do cliente
                </label>
                <textarea
                  rows={2}
                  value={form.observacoes || ''}
                  onChange={(e) => setForm((p) => ({ ...p, observacoes: e.target.value }))}
                  placeholder="Contexto familiar, preferências de horário, histórico de atendimento..."
                  className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>
            </div>
          )}

          {tab === 'dependentes' && (
            <DependentManagerSection
              mode="staff"
              compact
              clientId={client.id}
              defaultNationality={form.nacionalidade || client.nacionalidade || 'Brasileira'}
              role={role}
              dependents={clientDeps}
              activeCase={clientCases[0] || null}
              caseDocuments={clientCaseDocs}
              canEdit={role === 'admin' || role === 'consultor'}
              onRefresh={onRefresh}
            />
          )}

          {tab === 'docs_extras' && (
            <ExtraDocumentsLegalizationSection
              mode="staff"
              compact
              client={client}
              role={role}
              dependents={clientDeps}
              activeCase={clientCases[0] || null}
              caseDocuments={clientCaseDocs}
              isMercosulRoute={
                !clientCases[0] ||
                clientCases[0].visaCategoryId === 'visa_15_mercosul' ||
                (clientCases[0].titulo || '').toLowerCase().includes('mercosul')
              }
              canEdit={role === 'admin' || role === 'consultor'}
              onRefresh={onRefresh}
            />
          )}

          {tab === 'processos' && (
            <div className="space-y-2.5">
              {clientCases.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center border border-dashed border-[#DDD6C7] dark:border-[#1C324B] rounded-xl">
                  Nenhum processo SERMIG aberto para este cliente.
                </p>
              ) : (
                clientCases.map((cs) => (
                  <div
                    key={cs.id}
                    className="p-3.5 rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100 truncate">
                        {cs.titulo}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                        {cs.statusSermig} · Etapa {cs.etapaPipeline}/15 · {cs.prioridade}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onOpenCaseInDrawer && (
                        <button
                          type="button"
                          onClick={() => onOpenCaseInDrawer(cs.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] text-xs font-semibold whitespace-nowrap"
                        >
                          Editar na Gaveta
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenCase(cs.id);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C] whitespace-nowrap"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Ficha
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'portal' && (() => {
            const emailProvider = classifyClientEmailProvider(form.email || client.email);
            const portalLink = describeClientPortalLinkState({
              email: form.email || client.email,
              userId: form.userId ?? client.userId,
              portalLiberado: form.portalLiberado,
            });
            const inviteMessage = buildClientPortalInviteMessage({
              clientName: form.nomeCompleto || client.nomeCompleto,
              clientEmail: form.email || client.email,
              modalityName: CONSULTANCY_PLANS[normalizePaidModality(form.modalidadeConsultoria)].nome,
              portalUrl: `${window.location.origin}/acompanhar`,
            });
            return (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100">
                      Acesso ao Portal do Cliente
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Status atual: {form.portalLiberado ? 'Liberado' : 'Bloqueado / Não liberado'} · {portalLink.statusText}
                    </p>
                  </div>
                  {(role === 'admin' || role === 'consultor') && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleTogglePortal(!form.portalLiberado)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
                        form.portalLiberado
                          ? 'border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300'
                          : 'bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33]'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {form.portalLiberado ? 'Suspender Acesso' : 'Liberar Portal Agora'}
                    </button>
                  )}
                </div>

                {(role === 'admin' || role === 'consultor') && (
                  <SelectableChipsField
                    label="Modalidade contratada"
                    value={form.modalidadeConsultoria || 'completa'}
                    onChange={(v) =>
                      void handleTogglePortal(Boolean(form.portalLiberado), v as PaidConsultancyModality)
                    }
                    options={[
                      { value: 'completa', label: 'Consultoria Completa' },
                      { value: 'orientativa', label: 'Consultoria Orientativa' },
                    ]}
                  />
                )}
              </div>

              <div className="p-4 rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#0D1E31] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100">
                    Método de acesso ({emailProvider.providerLabel})
                  </p>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                    {emailProvider.normalizedEmail || 'Sem e-mail'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {emailProvider.adminHint}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(inviteMessage);
                        setCopiedInvite(true);
                        window.setTimeout(() => setCopiedInvite(false), 2200);
                      } catch {
                        // ignore clipboard failure
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16304C]"
                  >
                    {copiedInvite ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedInvite ? 'Instruções copiadas' : 'Copiar instruções de acesso'}
                  </button>
                  {(form.whatsapp || client.whatsapp) && (
                    <button
                      type="button"
                      onClick={() => openExternalSafe(buildWhatsAppUrl(form.whatsapp || client.whatsapp, inviteMessage))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] text-xs font-semibold"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Enviar por WhatsApp
                    </button>
                  )}
                </div>
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <p>
                  <strong className="text-[#0B1F33] dark:text-slate-100">Aceite LGPD:</strong>{' '}
                  {client.lgpdAceito
                    ? `Confirmado em ${client.lgpdAceitoEm ? formatDateBR(client.lgpdAceitoEm) : 'registro ativo'} (${client.lgpdVersao || 'v2'})`
                    : 'Pendente de aceite no Portal'}
                </p>
              </div>
            </div>
            );
          })()}
        </>
      )}
    </SlideOverDrawer>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. CASE QUICK DRAWER                                                       */
/* -------------------------------------------------------------------------- */

export interface CaseQuickDrawerProps {
  caseItem: Case | null;
  client?: Client;
  docs?: CaseDocument[];
  tasks?: Task[];
  deadlines?: Deadline[];
  generatedDocuments?: GeneratedDocument[];
  assessments?: ViabilityAssessment[];
  communicationLogs?: CommunicationLog[];
  bloqueioProtocoloMinimo?: number;
  brandName?: string;
  onClose: () => void;
  role: UserRole;
  userName: string;
  staffUsers: UserProfile[];
  visaCategories: VisaCategory[];
  onRefresh: () => Promise<void>;
  onOpenFullCase: (caseId: string) => void;
  onOpenClientInDrawer?: (clientId: string) => void;
}

export const CaseQuickDrawer: React.FC<CaseQuickDrawerProps> = ({
  caseItem,
  client,
  docs = [],
  tasks = [],
  deadlines = [],
  generatedDocuments = [],
  assessments = [],
  communicationLogs = [],
  bloqueioProtocoloMinimo = 100,
  brandName = 'D&M Integra Chile',
  onClose,
  role,
  userName,
  staffUsers,
  visaCategories,
  onRefresh,
  onOpenFullCase,
  onOpenClientInDrawer,
}) => {
  const [tab, setTab] = useState<'resumo' | 'documentos' | 'andamentos'>('resumo');
  const [titulo, setTitulo] = useState('');
  const [statusSermig, setStatusSermig] = useState<Case['statusSermig']>('Não protocolado');
  const [etapaPipeline, setEtapaPipeline] = useState<number>(1);
  const [prioridade, setPrioridade] = useState<Case['prioridade']>('Média');
  const [tipoServico, setTipoServico] = useState<Case['tipoServico']>('Residência Temporal');
  const [visaCategoryId, setVisaCategoryId] = useState('');
  const [consultorId, setConsultorId] = useState('');
  const [numeroPedidoSermig, setNumeroPedidoSermig] = useState('');
  const [dataProtocolo, setDataProtocolo] = useState('');
  const [prazoRequerimento, setPrazoRequerimento] = useState('');
  const [dataLimiteEntrada, setDataLimiteEntrada] = useState('');
  const [dataVencimentoResidencia, setDataVencimentoResidencia] = useState('');
  const [observacoesInternas, setObservacoesInternas] = useState('');
  const [notaDespacho, setNotaDespacho] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingDocId, setSavingDocId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showSecondaryFields, setShowSecondaryFields] = useState(false);

  const initializedCaseIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!caseItem?.id) {
      initializedCaseIdRef.current = null;
      return;
    }
    if (initializedCaseIdRef.current === caseItem.id) return;
    initializedCaseIdRef.current = caseItem.id;
    setTab('resumo');
    setSavedNotice(false);
    setShowSecondaryFields(false);
    setTitulo(caseItem.titulo || '');
    setStatusSermig(caseItem.statusSermig || 'Não protocolado');
    setEtapaPipeline(caseItem.etapaPipeline || 1);
    setPrioridade(caseItem.prioridade || 'Média');
    setTipoServico(caseItem.tipoServico || 'Residência Temporal');
    setVisaCategoryId(caseItem.visaCategoryId || '');
    setConsultorId(caseItem.consultorId || '');
    setNumeroPedidoSermig(caseItem.numeroPedidoSermig || '');
    setDataProtocolo(normalizeDateInputValue(caseItem.dataProtocolo));
    setPrazoRequerimento(normalizeDateInputValue(caseItem.prazoRequerimento));
    setDataLimiteEntrada(normalizeDateInputValue(caseItem.dataLimiteEntrada));
    setDataVencimentoResidencia(normalizeDateInputValue(caseItem.dataVencimentoResidencia));
    setObservacoesInternas(caseItem.observacoesInternas || '');
    setNotaDespacho('');
  }, [caseItem]);

  const caseDocs = useMemo(
    () => (caseItem ? docs.filter((d) => d.caseId === caseItem.id) : []),
    [caseItem, docs],
  );
  const docSummary = useMemo(() => summarizeCaseDocuments(caseDocs), [caseDocs]);
  const drawerPlaybook = useMemo(
    () =>
      caseItem
        ? evaluateCaseProcessState({
            caseItem: { ...caseItem, etapaPipeline, statusSermig },
            client,
            docs,
            tasks,
            deadlines,
            generatedDocuments,
            assessments,
            communicationLogs,
            bloqueioProtocoloMinimo,
          })
        : null,
    [
      caseItem,
      etapaPipeline,
      statusSermig,
      client,
      docs,
      tasks,
      deadlines,
      generatedDocuments,
      assessments,
      communicationLogs,
      bloqueioProtocoloMinimo,
    ],
  );
  const historyList = useMemo(
    () => (caseItem?.historicoStatusSermig ? [...caseItem.historicoStatusSermig] : []),
    [caseItem],
  );

  const staffOptions = useMemo(
    () => staffUsers.filter((u) => u.status === 'ativo').map((u) => ({ value: u.uid, label: u.nome })),
    [staffUsers],
  );
  const visaOptions = useMemo(
    () => visaCategories.map((v) => ({ value: v.id, label: v.nomePortugues, hint: v.codigo })),
    [visaCategories],
  );
  const pipelineOptions = useMemo(
    () => PIPELINE_STAGES.map((st) => ({ value: String(st.numero), label: `${st.numero}. ${st.nome}` })),
    [],
  );

  const handleSave = async () => {
    if (!caseItem) return;
    setSaving(true);
    try {
      const updated = buildUpdatedCaseFromDrawer(
        caseItem,
        {
          titulo,
          statusSermig,
          etapaPipeline,
          prioridade,
          tipoServico,
          visaCategoryId,
          consultorId,
          numeroPedidoSermig,
          dataProtocolo,
          prazoRequerimento,
          dataLimiteEntrada,
          dataVencimentoResidencia,
          observacoesInternas,
          notaDespacho,
        },
        userName,
      );
      await saveDocumentAudited(
        'cases',
        caseItem.id,
        updated as unknown as Record<string, unknown>,
        false,
        role,
        'processo_gaveta',
        caseItem,
      );
      await onRefresh();
      setNotaDespacho('');
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const handleInlineDocStatus = async (doc: CaseDocument, nextStatus: CaseDocument['status']) => {
    setSavingDocId(doc.id);
    try {
      const updated: CaseDocument = {
        ...doc,
        status: nextStatus,
        motivoReprovacao: nextStatus === 'Reprovado' ? doc.motivoReprovacao : undefined,
      };
      await saveDocumentAudited(
        'caseDocuments',
        doc.id,
        updated as unknown as Record<string, unknown>,
        false,
        role,
        'documento_status_gaveta',
        doc,
      );
      await onRefresh();
    } finally {
      setSavingDocId(null);
    }
  };

  return (
    <SlideOverDrawer
      open={Boolean(caseItem)}
      onClose={onClose}
      widthClass="max-w-2xl"
      title={titulo || caseItem?.titulo || 'Processo SERMIG'}
      subtitle={
        caseItem
          ? `${client?.nomeCompleto || 'Titular'} · Etapa ${etapaPipeline}/15 · ${statusSermig || 'Não protocolado'}`
          : undefined
      }
      headerActions={
        caseItem ? (
          <div className="flex items-center gap-1.5">
            {client && onOpenClientInDrawer && (
              <button
                type="button"
                onClick={() => onOpenClientInDrawer(client.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#11263D] text-[#0B1F33] dark:text-slate-200 text-xs font-semibold whitespace-nowrap hover:bg-[#FAF9F6] dark:hover:bg-[#16304C]"
              >
                <User className="w-3.5 h-3.5" />
                Cliente
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullCase(caseItem.id);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] text-xs font-semibold whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Ficha Completa
            </button>
          </div>
        ) : undefined
      }
      footer={
        caseItem && (tab === 'resumo' || tab === 'andamentos') ? (
          <div className="flex items-center gap-2">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" /> Processo atualizado
              </span>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] text-xs font-semibold disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Salvando...' : tab === 'andamentos' && notaDespacho.trim() ? 'Registrar Andamento' : 'Salvar Alterações'}
            </button>
          </div>
        ) : undefined
      }
    >
      {caseItem && (
        <>
          {drawerPlaybook && (
            <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50/80 dark:bg-[#111C30] p-3.5 space-y-3">
              {/* 5 Fases do Processo (clique para ajustar a etapa) */}
              <div className="grid grid-cols-5 gap-1">
                {MACRO_FUNNEL_STAGES.map((stage) => {
                  const isCurrent = drawerPlaybook.currentMacro.id === stage.id;
                  const isDone = stage.ordem < drawerPlaybook.currentMacro.ordem;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => {
                        const target = resolveTargetPipelineStep(stage.id, etapaPipeline);
                        setEtapaPipeline(target);
                      }}
                      title={`${stage.ordem}. ${stage.nome}`}
                      className={`px-1.5 py-1.5 rounded-md text-[10px] font-semibold text-center truncate transition-colors border ${
                        isCurrent
                          ? 'bg-[#0B1F33] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-[#0B1F33] dark:border-[#E5C77B]'
                          : isDone
                            ? 'bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                            : 'bg-white dark:bg-[#0D1E31] text-slate-500 dark:text-slate-400 border-slate-200 dark:border-[#243B56] hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {stage.ordem}. {stage.nomeCurto}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-900 dark:text-white">
                  {drawerPlaybook.currentSubStageName}
                </span>
                <span className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                  Prontidão {drawerPlaybook.completedGatesCount}/{drawerPlaybook.gates.length} ({drawerPlaybook.readinessPct}%)
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                <strong className="text-slate-800 dark:text-slate-100">Próximo passo:</strong>{' '}
                {drawerPlaybook.nextAction.title}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {drawerPlaybook.canQuickAdvance && drawerPlaybook.nextSubStage && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      const nextStep = drawerPlaybook.nextSubStage!.numero;
                      setEtapaPipeline(nextStep);
                      setSaving(true);
                      try {
                        const updated = buildUpdatedCaseFromDrawer(
                          caseItem,
                          {
                            titulo,
                            statusSermig,
                            etapaPipeline: nextStep,
                            prioridade,
                            tipoServico,
                            visaCategoryId,
                            consultorId,
                            numeroPedidoSermig,
                            dataProtocolo,
                            prazoRequerimento,
                            dataLimiteEntrada,
                            dataVencimentoResidencia,
                            observacoesInternas,
                            notaDespacho,
                          },
                          userName,
                        );
                        await saveDocumentAudited(
                          'cases',
                          caseItem.id,
                          updated as unknown as Record<string, unknown>,
                          false,
                          role,
                          'avancar_etapa_gaveta',
                          caseItem,
                        );
                        await onRefresh();
                        setSavedNotice(true);
                        window.setTimeout(() => setSavedNotice(false), 2000);
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-[11px] font-semibold disabled:opacity-50 whitespace-nowrap"
                  >
                    <span>Avançar p/ Et. {drawerPlaybook.nextSubStage.numero}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
                {client?.whatsapp && (
                  <button
                    type="button"
                    onClick={() => {
                      const msg = buildCaseWhatsAppSummary({
                        caseItem,
                        clientName: client.nomeCompleto,
                        brandName,
                        playbook: drawerPlaybook,
                      });
                      openExternalSafe(buildWhatsAppUrl(client.whatsapp, msg));
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold whitespace-nowrap"
                  >
                    <MessageSquare className="w-3 h-3" />
                    Enviar Status WhatsApp
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F4F1EA] dark:bg-[#11263D] w-fit">
            {[
              { id: 'resumo' as const, label: 'Acompanhamento' },
              { id: 'documentos' as const, label: `Documentos (${caseDocs.length})` },
              { id: 'andamentos' as const, label: `Andamentos (${historyList.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors tabular-nums ${
                  tab === t.id
                    ? 'bg-white dark:bg-[#0D1E31] text-[#0B1F33] dark:text-white shadow-xs'
                    : 'text-[#4A5A6D] dark:text-slate-300 hover:text-[#0B1F33] dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'resumo' && (
            <div className="space-y-4">
              {/* Campos essenciais de acompanhamento diário */}
              <SelectableChipsField
                label="Status no SERMIG"
                value={statusSermig}
                onChange={(v) => setStatusSermig(v as Case['statusSermig'])}
                options={STATUS_SERMIG_OPTIONS}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <SmartCombobox
                  label="Etapa do Pipeline (1 a 15)"
                  value={String(etapaPipeline)}
                  onChange={(v) => setEtapaPipeline(Number(v) || 1)}
                  options={pipelineOptions}
                  allowCustom={false}
                />
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    Nº do Pedido SERMIG
                  </label>
                  <input
                    type="text"
                    value={numeroPedidoSermig}
                    onChange={(e) => setNumeroPedidoSermig(e.target.value)}
                    placeholder="Ex.: SOL-2026-000123"
                    className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono"
                  />
                </div>
              </div>

              {/* Campos secundários recolhidos por padrão para foco */}
              <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] overflow-hidden">
                <button
                  type="button"
                  aria-expanded={showSecondaryFields}
                  onClick={() => setShowSecondaryFields((v) => !v)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] dark:bg-[#11263D] flex items-center justify-between gap-2 text-left hover:bg-[#F3EFE6] dark:hover:bg-[#16304C] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0B1F33] dark:text-slate-100">
                      Detalhes, datas e responsável
                    </p>
                    <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 truncate mt-0.5">
                      {summarizeQuickDrawerSecondaryState({
                        prioridade,
                        consultorNome: staffUsers.find((u) => u.uid === consultorId)?.nome,
                        dates: [
                          dataProtocolo,
                          prazoRequerimento,
                          dataLimiteEntrada,
                          dataVencimentoResidencia,
                        ],
                      })}
                    </p>
                  </div>
                  {showSecondaryFields ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>

                {showSecondaryFields && (
                  <div className="p-3.5 space-y-4 bg-white dark:bg-[#0D1E31] border-t border-[#E5DFD2] dark:border-[#1C324B]">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                        Título do Processo
                      </label>
                      <input
                        type="text"
                        value={titulo}
                        onChange={(e) => setTitulo(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs font-medium text-[#0B1F33] dark:text-slate-100"
                      />
                    </div>

                    <SelectableChipsField
                      label="Prioridade"
                      value={prioridade}
                      onChange={(v) => setPrioridade(v as Case['prioridade'])}
                      options={PRIORIDADE_OPTIONS}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <SmartCombobox
                        label="Tipo de serviço"
                        value={tipoServico}
                        onChange={(v) => setTipoServico(v as Case['tipoServico'])}
                        options={TIPO_SERVICO_OPTIONS.map((t) => ({ value: t, label: t }))}
                        allowCustom={false}
                      />
                      <SmartCombobox
                        label="Subcategoria de Visto"
                        value={visaCategoryId}
                        onChange={setVisaCategoryId}
                        options={visaOptions}
                        allowCustom={false}
                      />
                      <div className="sm:col-span-2">
                        <SmartCombobox
                          label="Consultor responsável"
                          value={consultorId}
                          onChange={setConsultorId}
                          options={staffOptions}
                          allowCustom={false}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                          Data do Protocolo SERMIG
                        </label>
                        <SafeDateInput
                          value={dataProtocolo}
                          onChange={setDataProtocolo}
                          className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                          Prazo de Requerimento
                        </label>
                        <SafeDateInput
                          value={prazoRequerimento}
                          onChange={setPrazoRequerimento}
                          className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                          Data Limite Entrada (90d)
                        </label>
                        <SafeDateInput
                          value={dataLimiteEntrada}
                          onChange={setDataLimiteEntrada}
                          className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                          Vencimento da Residência
                        </label>
                        <SafeDateInput
                          value={dataVencimentoResidencia}
                          onChange={setDataVencimentoResidencia}
                          className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                        Observações internas e estratégia do processo
                      </label>
                      <textarea
                        rows={2}
                        value={observacoesInternas}
                        onChange={(e) => setObservacoesInternas(e.target.value)}
                        placeholder="Detalhes de protocolo, pendências de apostila, observações do consultor..."
                        className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'documentos' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#11263D] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0B1F33] dark:text-slate-100 inline-flex items-center gap-1.5">
                    <FileCheck2 className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" />
                    Progresso do Dossiê
                  </span>
                  <span className="font-mono font-bold tabular-nums text-[#0B1F33] dark:text-slate-100">
                    {docSummary.completionPct}% ({docSummary.approved}/{docSummary.total})
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#E5DFD2] dark:bg-[#1C324B] overflow-hidden">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${docSummary.completionPct}%`,
                      backgroundColor: docSummary.completionPct >= 100 ? '#16A34A' : 'var(--color-primary)',
                    }}
                  />
                </div>
                <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 tabular-nums">
                  {docSummary.approved} aprovado(s) · {docSummary.pending} pendente(s) · {docSummary.rejected} reprovado(s)
                </p>
              </div>

              {caseDocs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center border border-dashed border-[#DDD6C7] dark:border-[#1C324B] rounded-xl">
                  Nenhum documento no checklist deste processo ainda.
                </p>
              ) : (
                <ul className="divide-y divide-[#ECE6DA] dark:divide-[#1C324B] border border-[#E5DFD2] dark:border-[#1C324B] rounded-xl overflow-hidden">
                  {caseDocs.map((d) => (
                    <li
                      key={d.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs bg-white dark:bg-[#0D1E31]"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0B1F33] dark:text-slate-100 truncate">
                          {d.nomeDocumento}
                        </p>
                        <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 truncate">
                          {d.pessoa || 'Titular'}
                          {d.dataValidadeCalculada ? ` · Validade ${formatDateBR(d.dataValidadeCalculada)}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {d.status !== 'Aprovado' && (
                          <button
                            type="button"
                            disabled={savingDocId === d.id}
                            onClick={() => void handleInlineDocStatus(d, 'Aprovado')}
                            aria-label={`Aprovar ${d.nomeDocumento}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-emerald-300 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/35 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/55 disabled:opacity-50 whitespace-nowrap"
                          >
                            <Check className="w-3 h-3" />
                            Aprovar
                          </button>
                        )}
                        <InlineStatusSelect
                          value={d.status}
                          options={STATUS_DOCUMENTO_OPTIONS}
                          saving={savingDocId === d.id}
                          tone={
                            d.status === 'Aprovado'
                              ? 'success'
                              : d.status === 'Reprovado'
                                ? 'danger'
                                : d.status === 'Enviado' || d.status === 'Em análise'
                                  ? 'info'
                                  : 'neutral'
                          }
                          ariaLabel={`Status de ${d.nomeDocumento}`}
                          onChange={(val) =>
                            void handleInlineDocStatus(d, val as CaseDocument['status'])
                          }
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === 'andamentos' && (
            <div className="space-y-4">
              <QuickPresetInput
                label="Registrar novo andamento / despacho SERMIG"
                multiline
                rows={3}
                value={notaDespacho}
                onChange={setNotaDespacho}
                placeholder="Escolha um modelo pronto ou descreva o despacho..."
                presets={DESPACHOS_SERMIG_PRESETS}
              />

              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-[#334155] dark:text-slate-300 inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" />
                  Histórico de Andamentos ({historyList.length})
                </p>
                {historyList.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-5 text-center border border-dashed border-[#DDD6C7] dark:border-[#1C324B] rounded-xl">
                    Nenhum andamento registrado para este processo ainda.
                  </p>
                ) : (
                  <ol className="divide-y divide-[#ECE6DA] dark:divide-[#1C324B] border border-[#E5DFD2] dark:border-[#1C324B] rounded-xl overflow-hidden">
                    {historyList.map((h, idx) => (
                      <li key={`${h.data}-${idx}`} className="px-3.5 py-2.5 bg-white dark:bg-[#0D1E31] space-y-0.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#0B1F33] dark:text-slate-100">{h.status}</span>
                          <span className="text-[11px] text-[#4A5A6D] dark:text-slate-400 font-mono tabular-nums">
                            {formatDateBR(h.data)}
                          </span>
                        </div>
                        {h.nota && (
                          <p className="text-[#4A5A6D] dark:text-slate-300 leading-relaxed">{h.nota}</p>
                        )}
                        {h.autor && (
                          <p className="text-[10px] text-slate-400">Por {h.autor}</p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </SlideOverDrawer>
  );
};
