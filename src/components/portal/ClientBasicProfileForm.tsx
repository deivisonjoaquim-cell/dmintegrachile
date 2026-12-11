import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileBadge2,
  Globe2,
  MapPin,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { Client, UserProfile } from '../../types/domain';
import {
  buildClientPersonalDataPatch,
  buildUserBasicProfilePatch,
  computeBasicProfileCompleteness,
  type PreferenciaContatoValue,
} from '../../utils/clientPortalPatches';
import { maskCPF, maskPhoneBR } from '../../utils/formatters';
import { normalizeDateInputValue } from '../../utils/dateUtils';
import { SafeDateInput } from '../shared/SafeDateInput';
import {
  updateClientPortalDocAudited,
  updateUserBasicProfileSelf,
} from '../../services/firestoreService';
import { translateAppError } from '../../services/errorService';

export interface ClientBasicProfileFormProps {
  userProfile: UserProfile;
  client?: Client | null;
  onSaved?: (message: string) => void | Promise<void>;
  onOpenIdentityDocs?: () => void;
  compactIntro?: boolean;
}

const ESTADO_CIVIL_OPTIONS = [
  'Solteiro(a)',
  'Casado(a)',
  'União Estável',
  'Divorciado(a)',
  'Viúvo(a)',
];

const ESCOLARIDADE_OPTIONS = [
  'Ensino Médio Completo',
  'Ensino Técnico',
  'Ensino Superior Incompleto',
  'Ensino Superior Completo',
  'Pós-graduação / Especialização',
  'Mestrado / Doutorado',
];

const OBJETIVO_CHILE_OPTIONS = [
  'Residência Temporal – Acordo Mercosul',
  'Trabalho / Contrato no Chile',
  'Empreender / Investir no Chile',
  'Aposentadoria / Renda Passiva',
  'Reunificação Familiar',
  'Estudos no Chile',
  'Mudança definitiva (ainda avaliando visto)',
];

function extractPassportFields(client?: Client | null, userProfile?: UserProfile | null): {
  numero: string;
  validade: string;
} {
  const rawPass = client?.passaporte as
    | string
    | { numero?: string; emissao?: string; validade?: string }
    | undefined;
  const fromClientNum =
    typeof rawPass === 'string' ? rawPass : rawPass && typeof rawPass === 'object' ? rawPass.numero || '' : '';
  const fromClientVal =
    rawPass && typeof rawPass === 'object' ? rawPass.validade || '' : '';
  return {
    numero: (fromClientNum || userProfile?.passaporteNumero || '').trim(),
    validade: (fromClientVal || userProfile?.passaporteValidade || '').trim(),
  };
}

export const ClientBasicProfileForm: React.FC<ClientBasicProfileFormProps> = ({
  userProfile,
  client,
  onSaved,
  onOpenIdentityDocs,
  compactIntro = false,
}) => {
  const initialPassport = extractPassportFields(client, userProfile);

  const [nomeCompleto, setNomeCompleto] = useState(
    client?.nomeCompleto || userProfile.nome || '',
  );
  const [cpf, setCpf] = useState(client?.cpf || userProfile.cpf || '');
  const [dataNascimento, setDataNascimento] = useState(
    normalizeDateInputValue(client?.dataNascimento || userProfile.dataNascimento || ''),
  );
  const [estadoCivil, setEstadoCivil] = useState(
    client?.estadoCivil || userProfile.estadoCivil || '',
  );
  const [nacionalidade, setNacionalidade] = useState(
    client?.nacionalidade || userProfile.nacionalidade || 'Brasileira',
  );
  const [naturalidade, setNaturalidade] = useState(
    client?.naturalidade || userProfile.naturalidade || '',
  );
  const [whatsapp, setWhatsapp] = useState(
    client?.whatsapp || userProfile.whatsapp || '',
  );
  const [preferenciaContato, setPreferenciaContato] = useState<PreferenciaContatoValue>(
    (client?.preferenciaContato || userProfile.preferenciaContato || 'WhatsApp') as PreferenciaContatoValue,
  );
  const [enderecoCompleto, setEnderecoCompleto] = useState(
    client?.enderecoCompleto || userProfile.enderecoCompleto || '',
  );
  const [contatoEmergencia, setContatoEmergencia] = useState(
    client?.contatoEmergencia || userProfile.contatoEmergencia || '',
  );
  const [passaporteNumero, setPassaporteNumero] = useState(initialPassport.numero);
  const [passaporteValidade, setPassaporteValidade] = useState(
    normalizeDateInputValue(initialPassport.validade),
  );
  const [profissao, setProfissao] = useState(
    client?.profissao || userProfile.profissao || '',
  );
  const [escolaridade, setEscolaridade] = useState(
    client?.escolaridade || userProfile.escolaridade || '',
  );
  const [objetivoChile, setObjetivoChile] = useState(
    client?.objetivoChile || userProfile.objetivoChile || '',
  );
  const [dataPrevistaMudanca, setDataPrevistaMudanca] = useState(
    client?.dataPrevistaMudanca || userProfile.dataPrevistaMudanca || '',
  );

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Sincroniza quando o perfil ou cliente remoto for carregado/atualizado
  useEffect(() => {
    const pass = extractPassportFields(client, userProfile);
    setNomeCompleto(client?.nomeCompleto || userProfile.nome || '');
    setCpf(client?.cpf || userProfile.cpf || '');
    setDataNascimento(normalizeDateInputValue(client?.dataNascimento || userProfile.dataNascimento || ''));
    setEstadoCivil(client?.estadoCivil || userProfile.estadoCivil || '');
    setNacionalidade(client?.nacionalidade || userProfile.nacionalidade || 'Brasileira');
    setNaturalidade(client?.naturalidade || userProfile.naturalidade || '');
    setWhatsapp(client?.whatsapp || userProfile.whatsapp || '');
    setPreferenciaContato(
      (client?.preferenciaContato || userProfile.preferenciaContato || 'WhatsApp') as PreferenciaContatoValue,
    );
    setEnderecoCompleto(client?.enderecoCompleto || userProfile.enderecoCompleto || '');
    setContatoEmergencia(client?.contatoEmergencia || userProfile.contatoEmergencia || '');
    setPassaporteNumero(pass.numero);
    setPassaporteValidade(normalizeDateInputValue(pass.validade));
    setProfissao(client?.profissao || userProfile.profissao || '');
    setEscolaridade(client?.escolaridade || userProfile.escolaridade || '');
    setObjetivoChile(client?.objetivoChile || userProfile.objetivoChile || '');
    setDataPrevistaMudanca(client?.dataPrevistaMudanca || userProfile.dataPrevistaMudanca || '');
  }, [
    client?.id,
    client?.updatedAt,
    userProfile.uid,
    userProfile.updatedAt,
  ]);

  const completeness = useMemo(
    () =>
      computeBasicProfileCompleteness({
        nomeCompleto,
        whatsapp,
        cpf,
        dataNascimento,
        estadoCivil,
        nacionalidade,
        profissao,
        enderecoCompleto,
        passaporteNumero,
      }),
    [
      nomeCompleto,
      whatsapp,
      cpf,
      dataNascimento,
      estadoCivil,
      nacionalidade,
      profissao,
      enderecoCompleto,
      passaporteNumero,
    ],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setSaving(true);
    try {
      const existingPassEmissao =
        client?.passaporte && typeof client.passaporte === 'object' && 'emissao' in client.passaporte
          ? ((client.passaporte as { emissao?: string }).emissao || '').trim()
          : '';
      const formPayload = {
        nomeCompleto,
        whatsapp,
        cpf,
        dataNascimento,
        estadoCivil,
        nacionalidade,
        naturalidade,
        enderecoCompleto,
        profissao,
        escolaridade,
        passaporte: existingPassEmissao
          ? { numero: passaporteNumero, emissao: existingPassEmissao, validade: passaporteValidade }
          : undefined,
        passaporteNumero,
        passaporteValidade,
        preferenciaContato,
        contatoEmergencia,
        objetivoChile,
        dataPrevistaMudanca,
      };

      const userPatch = buildUserBasicProfilePatch(formPayload);
      await updateUserBasicProfileSelf(userProfile.uid, userPatch);

      if (client?.id) {
        const clientPatch = buildClientPersonalDataPatch(formPayload);
        await updateClientPortalDocAudited(
          'clients',
          client.id,
          clientPatch,
          'dados_pessoais_basicos',
          {
            nomeCompleto: client.nomeCompleto,
            whatsapp: client.whatsapp,
            cpf: client.cpf,
            enderecoCompleto: client.enderecoCompleto,
            profissao: client.profissao,
          },
        );
      }

      const okMsg = client?.id
        ? 'Seus dados cadastrais foram salvos e sincronizados com o seu dossiê.'
        : 'Seus dados básicos foram salvos no seu cadastro com sucesso.';
      setStatusMsg({ kind: 'success', text: okMsg });
      if (onSaved) {
        await onSaved(okMsg);
      }
    } catch (err) {
      const friendly = translateAppError(err, { source: 'portal-basic-profile' });
      setStatusMsg({
        kind: 'error',
        text: `${friendly.title}: ${friendly.message}`,
      });
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] text-sm text-[#070E1C] dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#111B2E] focus:border-[#0F3D91] dark:focus:border-[#60A5FA] focus:outline-none transition-colors';
  const labelClass = 'block text-xs font-semibold text-[#070E1C] dark:text-slate-200 mb-1.5';

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-6"
    >
      {/* Cabeçalho e Progresso de Preenchimento */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <User className="w-5 h-5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#070E1C] dark:text-white">
                Meus Dados Básicos de Cadastro
              </h2>
            </div>
            {!compactIntro && (
              <p className="text-xs text-[#475569] dark:text-slate-400 leading-relaxed max-w-2xl">
                Preencha e mantenha seus dados básicos atualizados. Eles são usados para agilizar seu atendimento, preencher automaticamente contratos/procurações e preparar seu dossiê migratório no SERMIG.
              </p>
            )}
          </div>
          {onOpenIdentityDocs && (
            <button
              type="button"
              onClick={onOpenIdentityDocs}
              className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline shrink-0"
            >
              Gerenciar Meus Docs ID →
            </button>
          )}
        </div>

        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1220] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#0B1628] dark:text-slate-100 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
              Completude do cadastro básico: {completeness.filled} de {completeness.total} itens essenciais
            </span>
            <span className="font-mono font-bold text-[#0F3D91] dark:text-[#60A5FA] tabular-nums">
              {completeness.percentage}%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                completeness.percentage === 100
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : 'bg-[#0F3D91] dark:bg-[#3B82F6]'
              }`}
              style={{ width: `${completeness.percentage}%` }}
            />
          </div>
          {completeness.missingLabels.length > 0 ? (
            <p className="text-[11px] text-[#475569] dark:text-slate-400">
              Pendentes para cadastro completo: {completeness.missingLabels.join(', ')}.
            </p>
          ) : (
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Cadastro básico completo — pronto para emissão rápida de documentos e contrato.
            </p>
          )}
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            statusMsg.kind === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200'
          }`}
        >
          <span>{statusMsg.text}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="font-semibold underline shrink-0"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Bloco 1: Identificação Pessoal */}
      <fieldset className="space-y-4">
        <legend className="text-xs font-bold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#C9A86A] flex items-center gap-1.5">
          <FileBadge2 className="w-4 h-4" />
          1. Identificação Pessoal
        </legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2 lg:col-span-2">
            <label className={labelClass} htmlFor="cb-nome">
              Nome completo *
            </label>
            <input
              id="cb-nome"
              required
              minLength={2}
              maxLength={200}
              value={nomeCompleto}
              onChange={(e) => setNomeCompleto(e.target.value)}
              placeholder="Seu nome completo conforme documento"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="cb-cpf">
              CPF
            </label>
            <input
              id="cb-cpf"
              inputMode="numeric"
              maxLength={14}
              value={cpf}
              onChange={(e) => setCpf(maskCPF(e.target.value))}
              placeholder="000.000.000-00"
              className={`${inputClass} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="cb-nasc">
              Data de nascimento
            </label>
            <SafeDateInput
              id="cb-nasc"
              value={dataNascimento}
              onChange={(val) => setDataNascimento(val)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="cb-ecivil">
              Estado civil
            </label>
            <select
              id="cb-ecivil"
              value={estadoCivil}
              onChange={(e) => setEstadoCivil(e.target.value)}
              className={inputClass}
            >
              <option value="">Selecione...</option>
              {ESTADO_CIVIL_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="cb-nac">
              Nacionalidade
            </label>
            <input
              id="cb-nac"
              maxLength={80}
              value={nacionalidade}
              onChange={(e) => setNacionalidade(e.target.value)}
              placeholder="Brasileira"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className={labelClass} htmlFor="cb-nat">
              Naturalidade (Cidade / Estado de nascimento)
            </label>
            <input
              id="cb-nat"
              maxLength={120}
              value={naturalidade}
              onChange={(e) => setNaturalidade(e.target.value)}
              placeholder="Ex.: Rio de Janeiro – RJ"
              className={inputClass}
            />
          </div>
        </div>
      </fieldset>

      {/* Bloco 2: Contato e Endereço */}
      <fieldset className="space-y-4 pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B]">
        <legend className="text-xs font-bold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#C9A86A] flex items-center gap-1.5">
          <MapPin className="w-4 h-4" />
          2. Contato e Endereço Atual
        </legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className={labelClass} htmlFor="cb-email">
              E-mail de acesso (conta vinculada)
            </label>
            <input
              id="cb-email"
              value={client?.email || userProfile.email}
              readOnly
              disabled
              className={`${inputClass} opacity-75 cursor-not-allowed font-mono text-xs`}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="cb-whats">
              WhatsApp (com DDD ou +56)
            </label>
            <input
              id="cb-whats"
              inputMode="tel"
              maxLength={40}
              value={whatsapp}
              onChange={(e) => setWhatsapp(maskPhoneBR(e.target.value))}
              placeholder="+55 (11) 99999-0000"
              className={`${inputClass} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="cb-pref">
              Preferência de contato
            </label>
            <select
              id="cb-pref"
              value={preferenciaContato}
              onChange={(e) => setPreferenciaContato(e.target.value as PreferenciaContatoValue)}
              className={inputClass}
            >
              <option value="WhatsApp">WhatsApp</option>
              <option value="E-mail">E-mail</option>
              <option value="Ligação">Ligação</option>
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-2">
            <label className={labelClass} htmlFor="cb-end">
              Endereço residencial completo
            </label>
            <input
              id="cb-end"
              maxLength={300}
              value={enderecoCompleto}
              onChange={(e) => setEnderecoCompleto(e.target.value)}
              placeholder="Rua, número, complemento, bairro, cidade – UF, CEP"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="cb-emerg">
              Contato de emergência (opcional)
            </label>
            <input
              id="cb-emerg"
              maxLength={200}
              value={contatoEmergencia}
              onChange={(e) => setContatoEmergencia(e.target.value)}
              placeholder="Nome e telefone de familiar"
              className={inputClass}
            />
          </div>
        </div>
      </fieldset>

      {/* Bloco 3: Passaporte e Projeto Migratório */}
      <fieldset className="space-y-4 pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B]">
        <legend className="text-xs font-bold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#C9A86A] flex items-center gap-1.5">
          <Globe2 className="w-4 h-4" />
          3. Passaporte, Profissão e Projeto no Chile
        </legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className={labelClass} htmlFor="cb-pass-num">
              Número do Passaporte
            </label>
            <input
              id="cb-pass-num"
              maxLength={60}
              value={passaporteNumero}
              onChange={(e) => setPassaporteNumero(e.target.value.toUpperCase())}
              placeholder="Ex.: GC123456"
              className={`${inputClass} font-mono uppercase`}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="cb-pass-val">
              Validade do Passaporte
            </label>
            <SafeDateInput
              id="cb-pass-val"
              value={passaporteValidade}
              onChange={(val) => setPassaporteValidade(val)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="cb-prof">
              Profissão / Atividade atual
            </label>
            <input
              id="cb-prof"
              maxLength={160}
              value={profissao}
              onChange={(e) => setProfissao(e.target.value)}
              placeholder="Ex.: Engenheiro, Empresário, Designer..."
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="cb-esc">
              Escolaridade
            </label>
            <select
              id="cb-esc"
              value={escolaridade}
              onChange={(e) => setEscolaridade(e.target.value)}
              className={inputClass}
            >
              <option value="">Selecione...</option>
              {ESCOLARIDADE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="cb-obj">
              Objetivo principal no Chile
            </label>
            <select
              id="cb-obj"
              value={objetivoChile}
              onChange={(e) => setObjetivoChile(e.target.value)}
              className={inputClass}
            >
              <option value="">Selecione...</option>
              {OBJETIVO_CHILE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
              {objetivoChile && !OBJETIVO_CHILE_OPTIONS.includes(objetivoChile) && (
                <option value={objetivoChile}>{objetivoChile}</option>
              )}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="cb-mudanca">
              Previsão de mudança (opcional)
            </label>
            <input
              id="cb-mudanca"
              maxLength={40}
              value={dataPrevistaMudanca}
              onChange={(e) => setDataPrevistaMudanca(e.target.value)}
              placeholder="Ex.: Outubro/2026"
              className={inputClass}
            />
          </div>
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
        <p className="text-[11px] text-[#64748B] dark:text-slate-400">
          Seus dados são protegidos conforme a LGPD (Lei nº 13.709/2018) e visíveis apenas a você e à assessoria.
        </p>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#070E1C] dark:bg-[#0F3D91] text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60 transition-opacity"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Salvando dados...' : 'Salvar meus dados básicos'}
        </button>
      </div>
    </form>
  );
};
