import React from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  ChevronDown,
  ChevronUp,
  Download,
  Shield,
  Trash2,
} from 'lucide-react';
import type {
  Case,
  CaseDocument,
  Client,
  Dependent,
  EmpresaConfig,
  UserProfile,
} from '../../types/domain';
import { formatDateTimeBR } from '../../utils/formatters';
import { DependentManagerSection } from '../shared/DependentManagerSection';
import { ClientBasicProfileForm } from './ClientBasicProfileForm';
import { ClientTestimonialOptInCard } from './ClientTestimonialOptInCard';

interface PushPreferences {
  statusProcesso: boolean;
  documentos: boolean;
  mensagensEquipe: boolean;
}

interface PortalDadosTabProps {
  userProfile: UserProfile;
  client: Client | null;
  resolvedClient: Client | null;
  activeCase: Case | null;
  activeDocs: CaseDocument[];
  dependents: Dependent[];
  empresa: EmpresaConfig;
  pushSupport: { supported: boolean; permission: string };
  pushActive: boolean;
  pushMode: string | null;
  pushBusy: boolean;
  pushSettingsOpen: boolean;
  pushPrefs: PushPreferences;
  pushPrefsBusy: boolean;
  testNotifBusy: boolean;
  onOpenIdentityDocs: () => void;
  onSetFeedbackMsg: (msg: string) => void;
  onRefreshPortalSilent: () => Promise<void>;
  onEnablePush: () => void | Promise<void>;
  onDisablePush: () => void | Promise<void>;
  onTogglePushSettingsOpen: () => void;
  onTogglePushCategory: (key: keyof PushPreferences) => void | Promise<void>;
  onTestNotification: () => void | Promise<void>;
  onLgpdRequest: (tipo: 'exportação' | 'exclusão') => void;
}

export const PortalDadosTab: React.FC<PortalDadosTabProps> = ({
  userProfile,
  client,
  resolvedClient,
  activeCase,
  activeDocs,
  dependents,
  empresa,
  pushSupport,
  pushActive,
  pushMode,
  pushBusy,
  pushSettingsOpen,
  pushPrefs,
  pushPrefsBusy,
  testNotifBusy,
  onOpenIdentityDocs,
  onSetFeedbackMsg,
  onRefreshPortalSilent,
  onEnablePush,
  onDisablePush,
  onTogglePushSettingsOpen,
  onTogglePushCategory,
  onTestNotification,
  onLgpdRequest,
}) => {
  return (
    <div className="space-y-5">
      <ClientBasicProfileForm
        userProfile={userProfile}
        client={resolvedClient}
        onOpenIdentityDocs={onOpenIdentityDocs}
        onSaved={async (msg) => {
          onSetFeedbackMsg(msg);
          await onRefreshPortalSilent();
        }}
      />

      <section
        aria-label="Preferências de notificações push do processo"
        className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-4 no-print"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {pushActive ? (
              <BellRing className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <Bell className="w-5 h-5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
            )}
            <div>
              <h3 className="text-base font-bold text-[#070E1C] dark:text-white">Notificações do Processo</h3>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                {!pushSupport.supported
                  ? 'Alertas disponíveis somente dentro do portal neste dispositivo.'
                  : pushSupport.permission === 'denied'
                    ? 'Notificações bloqueadas nas permissões do navegador.'
                    : pushActive
                      ? pushMode === 'fcm'
                        ? 'Alertas instantâneos (Push) ativos neste dispositivo.'
                        : 'Alertas do navegador ativos.'
                      : 'Ative alertas para ser avisado assim que um documento for conferido.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {pushSupport.supported && pushSupport.permission !== 'denied' && !pushActive && (
              <button
                type="button"
                disabled={pushBusy}
                onClick={() => void onEnablePush()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F3D91] hover:bg-[#0B2E6E] dark:bg-[#3B82F6] text-xs font-semibold text-white whitespace-nowrap disabled:opacity-50"
              >
                <BellRing className="w-3.5 h-3.5" />
                {pushBusy ? 'Ativando...' : 'Ativar alertas'}
              </button>
            )}
            {pushSupport.supported && pushSupport.permission !== 'denied' && pushActive && (
              <button
                type="button"
                disabled={pushBusy}
                onClick={() => void onDisablePush()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs font-semibold text-[#475569] dark:text-slate-300 disabled:opacity-50"
              >
                <BellOff className="w-3.5 h-3.5" />
                Desativar
              </button>
            )}
            <button
              type="button"
              onClick={onTogglePushSettingsOpen}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100"
            >
              {pushSettingsOpen ? 'Ocultar categorias' : 'Escolher categorias'}
              {pushSettingsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {pushSettingsOpen && (
          <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    key: 'statusProcesso' as const,
                    label: 'Etapas e status SERMIG',
                    desc: 'Mudanças de fase, prazos e pareceres',
                  },
                  {
                    key: 'documentos' as const,
                    label: 'Documentos e checklist',
                    desc: 'Aprovações, pendências e solicitações',
                  },
                  {
                    key: 'mensagensEquipe' as const,
                    label: 'Mensagens da equipe',
                    desc: 'Respostas do consultor no chat',
                  },
                ] as const
              ).map((cat) => {
                const checked = pushPrefs[cat.key];
                return (
                  <button
                    key={cat.key}
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    disabled={pushPrefsBusy}
                    onClick={() => void onTogglePushCategory(cat.key)}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 min-h-[44px] rounded-lg border text-left transition-colors disabled:opacity-60 ${
                      checked
                        ? 'border-[#0F3D91]/40 dark:border-[#3B82F6]/50 bg-[#F7F8FA] dark:bg-[#111C30]'
                        : 'border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422]'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-semibold text-[#0B1628] dark:text-white leading-snug">{cat.label}</p>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-snug">{cat.desc}</p>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                        checked ? 'bg-[#0F3D91] dark:bg-[#3B82F6]' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white dark:bg-[#0D1422] transition-transform ${
                          checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
            {pushSupport.supported && pushSupport.permission !== 'denied' && (
              <button
                type="button"
                disabled={testNotifBusy || pushBusy}
                onClick={() => void onTestNotification()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs font-semibold text-[#0B1628] dark:text-slate-100 disabled:opacity-50"
              >
                <Bell className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                {testNotifBusy ? 'Enviando...' : 'Testar alerta neste navegador'}
              </button>
            )}
          </div>
        )}
      </section>

      {resolvedClient?.id && (
        <section
          aria-label="Dependentes familiares e regras documentais"
          className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6"
        >
          <DependentManagerSection
            mode="client"
            clientId={resolvedClient.id}
            defaultNationality={resolvedClient.nacionalidade || 'Brasileira'}
            role={userProfile?.role || 'cliente'}
            dependents={dependents}
            activeCase={activeCase}
            caseDocuments={activeDocs}
            canEdit={Boolean(resolvedClient?.id)}
            onRefresh={onRefreshPortalSilent}
            onFeedback={onSetFeedbackMsg}
          />
        </section>
      )}

      <ClientTestimonialOptInCard
        defaultNome={resolvedClient?.nomeCompleto || userProfile?.nome || ''}
        defaultCidadeOrigem={resolvedClient?.naturalidade || ''}
        defaultTipoVisto={activeCase?.subcategoriaIa || activeCase?.tipoServico || ''}
      />

      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Shield className="w-5 h-5 text-[#9A7B3E] dark:text-[#C9A86A]" />
          <h3 className="text-base font-bold text-[#070E1C] dark:text-white">Privacidade e Direitos LGPD (Lei nº 13.709/2018)</h3>
        </div>
        <p className="text-xs text-[#475569] dark:text-slate-400 font-mono tabular-nums">
          Consentimento registrado na versão {client?.lgpdVersao || empresa.termoLgpdVersao}
          {client?.lgpdAceitoEm ? ` em ${formatDateTimeBR(client.lgpdAceitoEm)}` : ''}.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onLgpdRequest('exportação')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#111B2E] text-xs font-semibold text-[#070E1C] dark:text-white hover:bg-[#F7F8FA] dark:hover:bg-[#16233B]"
          >
            <Download className="w-3.5 h-3.5" />
            Solicitar exportação de dados
          </button>
          <button
            type="button"
            onClick={() => onLgpdRequest('exclusão')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-200 dark:border-red-900/50 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Solicitar exclusão de dados
          </button>
        </div>
      </div>
    </div>
  );
};
