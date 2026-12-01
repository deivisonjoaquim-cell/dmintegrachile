import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  FolderOpen,
  MessageSquare,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  Case,
  Client,
  Dependent,
  Lead,
  PaidConsultancyModality,
  UserProfile,
  UserRole,
  VisaCategory,
} from '../../types/domain';
import {
  makeId,
  saveDocumentAudited,
  setClientPortalAccessAudited,
  deleteDocumentAudited,
} from '../../services/firestoreService';
import { PIPELINE_STAGES } from '../../data/seeds';
import { formatDateBR, buildWhatsAppUrl } from '../../utils/formatters';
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
  PARENTESCO_OPTIONS,
  PRIORIDADE_OPTIONS,
  PROFISSOES_OPTIONS,
  STATUS_SERMIG_OPTIONS,
  TIPO_SERVICO_OPTIONS,
} from '../../utils/panelFieldCatalog';
import {
  QuickPresetInput,
  SelectableChipsField,
  SlideOverDrawer,
  SmartCombobox,
} from './SmartFieldControls';

/* -------------------------------------------------------------------------- */
/* 1. LEAD QUICK DRAWER                                                       */
/* -------------------------------------------------------------------------- */

export interface LeadQuickDrawerProps {
  lead: Lead | null;
  onClose: () => void;
  role: UserRole;
  staffUsers: UserProfile[];
  onRefresh: () => Promise<void>;
  onOpenConvertWizard?: (lead: Lead) => void;
}

export const LeadQuickDrawer: React.FC<LeadQuickDrawerProps> = ({
  lead,
  onClose,
  role,
  staffUsers,
  onRefresh,
  onOpenConvertWizard,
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

  useEffect(() => {
    if (!lead) return;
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
              {onOpenConvertWizard && !lead.convertedClientId && (role === 'admin' || role === 'consultor') && (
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
  onRefresh: () => Promise<void>;
  onOpenCase: (caseId: string) => void;
}

export const ClientQuickDrawer: React.FC<ClientQuickDrawerProps> = ({
  client,
  onClose,
  role,
  dependents,
  cases,
  onRefresh,
  onOpenCase,
}) => {
  const [tab, setTab] = useState<'perfil' | 'dependentes' | 'processos' | 'portal'>('perfil');
  const [form, setForm] = useState<Partial<Client>>({});
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [newDepName, setNewDepName] = useState('');
  const [newDepRel, setNewDepRel] = useState<Dependent['parentesco']>('Cônjuge');
  const [newDepPass, setNewDepPass] = useState('');

  useEffect(() => {
    if (!client) return;
    setForm({ ...client });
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

  const handleSaveProfile = async () => {
    if (!client) return;
    setSaving(true);
    try {
      const updated: Client = {
        ...client,
        ...form,
        nomeCompleto: (form.nomeCompleto || client.nomeCompleto).trim(),
        email: (form.email || client.email).trim().toLowerCase(),
        whatsapp: (form.whatsapp || client.whatsapp).trim(),
      };
      await saveDocumentAudited(
        'clients',
        client.id,
        updated as unknown as Record<string, unknown>,
        false,
        role,
        'cliente_gaveta',
        client,
      );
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

  const handleAddDep = async () => {
    if (!client || !newDepName.trim()) return;
    setSaving(true);
    try {
      const id = makeId('dep');
      const dep: Dependent = {
        id,
        clientId: client.id,
        nomeCompleto: newDepName.trim(),
        parentesco: newDepRel,
        nacionalidade: client.nacionalidade || 'Brasileira',
        passaporteNumero: newDepPass.trim() || undefined,
      };
      await saveDocumentAudited('dependents', id, dep as unknown as Record<string, unknown>, true, role, 'dependente');
      setNewDepName('');
      setNewDepPass('');
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDep = async (dep: Dependent) => {
    setSaving(true);
    try {
      await deleteDocumentAudited('dependents', dep.id, role, dep);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SlideOverDrawer
      open={Boolean(client)}
      onClose={onClose}
      widthClass="max-w-2xl"
      title={client?.nomeCompleto || 'Cliente'}
      subtitle={
        client
          ? `${client.email} · ${client.whatsapp}${client.cpf ? ` · CPF ${client.cpf}` : ''}`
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
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F4F1EA] dark:bg-[#11263D] w-fit">
            {[
              { id: 'perfil' as const, label: 'Perfil' },
              { id: 'dependentes' as const, label: `Dependentes (${clientDeps.length})` },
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
                    className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono"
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
                  <input
                    type="date"
                    value={form.passaporte?.validade || ''}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        passaporte: { ...(p.passaporte || {}), validade: e.target.value },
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
            </div>
          )}

          {tab === 'dependentes' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={newDepName}
                  onChange={(e) => setNewDepName(e.target.value)}
                  placeholder="Nome completo do dependente..."
                  className="sm:col-span-5 px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100"
                />
                <select
                  aria-label="Parentesco"
                  value={newDepRel}
                  onChange={(e) => setNewDepRel(e.target.value as Dependent['parentesco'])}
                  className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100"
                >
                  {PARENTESCO_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newDepPass}
                  onChange={(e) => setNewDepPass(e.target.value)}
                  placeholder="Passaporte"
                  className="sm:col-span-2 px-2.5 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono"
                />
                <button
                  type="button"
                  disabled={saving || !newDepName.trim()}
                  onClick={() => void handleAddDep()}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] text-xs font-semibold disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Incluir
                </button>
              </div>

              {clientDeps.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-[#DDD6C7] dark:border-[#1C324B] rounded-xl">
                  Nenhum dependente vinculado a este titular.
                </p>
              ) : (
                <ul className="divide-y divide-[#ECE6DA] dark:divide-[#1C324B] border border-[#E5DFD2] dark:border-[#1C324B] rounded-xl overflow-hidden">
                  {clientDeps.map((dep) => (
                    <li key={dep.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold text-[#0B1F33] dark:text-slate-100">{dep.nomeCompleto}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {dep.parentesco} · {dep.nacionalidade || 'Brasileira'}
                          {dep.passaporteNumero ? ` · Passaporte ${dep.passaporteNumero}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteDep(dep)}
                        aria-label={`Remover ${dep.nomeCompleto}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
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
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCase(cs.id);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C] whitespace-nowrap shrink-0"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Abrir Ficha
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'portal' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100">
                      Acesso ao Portal do Cliente
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Status atual: {form.portalLiberado ? 'Liberado' : 'Bloqueado / Não liberado'}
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

              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <p>
                  <strong className="text-[#0B1F33] dark:text-slate-100">Aceite LGPD:</strong>{' '}
                  {client.lgpdAceito
                    ? `Confirmado em ${client.lgpdAceitoEm ? formatDateBR(client.lgpdAceitoEm) : 'registro ativo'} (${client.lgpdVersao || 'v2'})`
                    : 'Pendente de aceite no Portal'}
                </p>
              </div>
            </div>
          )}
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
  onClose: () => void;
  role: UserRole;
  userName: string;
  staffUsers: UserProfile[];
  visaCategories: VisaCategory[];
  onRefresh: () => Promise<void>;
  onOpenFullCase: (caseId: string) => void;
}

export const CaseQuickDrawer: React.FC<CaseQuickDrawerProps> = ({
  caseItem,
  client,
  onClose,
  role,
  userName,
  staffUsers,
  visaCategories,
  onRefresh,
  onOpenFullCase,
}) => {
  const [statusSermig, setStatusSermig] = useState<Case['statusSermig']>('Não protocolado');
  const [etapaPipeline, setEtapaPipeline] = useState<number>(1);
  const [prioridade, setPrioridade] = useState<Case['prioridade']>('Média');
  const [tipoServico, setTipoServico] = useState<Case['tipoServico']>('Residência Temporal');
  const [visaCategoryId, setVisaCategoryId] = useState('');
  const [consultorId, setConsultorId] = useState('');
  const [numeroPedidoSermig, setNumeroPedidoSermig] = useState('');
  const [notaDespacho, setNotaDespacho] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!caseItem) return;
    setStatusSermig(caseItem.statusSermig);
    setEtapaPipeline(caseItem.etapaPipeline || 1);
    setPrioridade(caseItem.prioridade || 'Média');
    setTipoServico(caseItem.tipoServico || 'Residência Temporal');
    setVisaCategoryId(caseItem.visaCategoryId || '');
    setConsultorId(caseItem.consultorId || '');
    setNumeroPedidoSermig(caseItem.numeroPedidoSermig || '');
    setNotaDespacho('');
    setSavedNotice(false);
  }, [caseItem]);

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
      const nextHistory = [...(caseItem.historicoStatusSermig || [])];
      if (notaDespacho.trim() || statusSermig !== caseItem.statusSermig) {
        nextHistory.unshift({
          status: statusSermig,
          data: new Date().toISOString(),
          nota: notaDespacho.trim() || `Status atualizado para ${statusSermig}`,
          autor: userName,
        });
      }
      const updated: Case = {
        ...caseItem,
        statusSermig,
        etapaPipeline,
        prioridade,
        tipoServico,
        visaCategoryId: visaCategoryId || undefined,
        consultorId: consultorId || undefined,
        numeroPedidoSermig: numeroPedidoSermig.trim() || undefined,
        historicoStatusSermig: nextHistory,
      };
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

  return (
    <SlideOverDrawer
      open={Boolean(caseItem)}
      onClose={onClose}
      widthClass="max-w-xl"
      title={caseItem?.titulo || 'Processo SERMIG'}
      subtitle={
        caseItem
          ? `${client?.nomeCompleto || 'Titular'} · Etapa ${etapaPipeline}/15 · ${statusSermig}`
          : undefined
      }
      headerActions={
        caseItem ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullCase(caseItem.id);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] text-xs font-semibold whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Abrir Ficha Completa
          </button>
        ) : undefined
      }
      footer={
        caseItem ? (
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
              {saving ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        ) : undefined
      }
    >
      {caseItem && (
        <>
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
          </div>

          <QuickPresetInput
            label="Registrar andamento / despacho rápido SERMIG"
            multiline
            rows={2}
            value={notaDespacho}
            onChange={setNotaDespacho}
            placeholder="Escolha um modelo pronto ou descreva o andamento..."
            presets={DESPACHOS_SERMIG_PRESETS}
          />
        </>
      )}
    </SlideOverDrawer>
  );
};
