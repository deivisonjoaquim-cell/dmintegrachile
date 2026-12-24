import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, Calendar, Handshake, MessageCircle } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import type {
  Appointment,
  Case,
  CaseDocument,
  Client,
  CommunicationLog,
  Deadline,
  Dependent,
  EmpresaConfig,
  LegalSource,
  PartnerPublic,
  UserProfile,
  VisaCategory,
  VisaRequirement,
} from '../../types/domain';
import { lazyWithRetry } from '../../utils/dynamicImportRecovery';
import {
  buildGoogleCalendarUrl,
  buildWhatsAppUrl,
  downloadIcsFile,
  formatDateBR,
  formatDateTimeBR,
} from '../../utils/formatters';
import { localizePartnerPublicDescription } from '../../utils/partnerHelpers';
import { getPortalTabsCopy } from '../../utils/portalTabsI18n';
import { QuickConsultantChat } from './QuickConsultantChat';

const PortalBibliotecaLegal = lazyWithRetry(() =>
  import('./PortalBibliotecaLegal').then((m) => ({ default: m.PortalBibliotecaLegal })),
);
const SermigSimulator = lazyWithRetry(() =>
  import('../SermigSimulator').then((m) => ({ default: m.SermigSimulator })),
);
const CuratedPartnerNetwork = lazyWithRetry(() =>
  import('../partners/CuratedPartnerNetwork').then((m) => ({ default: m.CuratedPartnerNetwork })),
);

interface PortalAjudaTabProps {
  helpSection: 'suporte' | 'biblioteca' | 'parceiros' | 'simulador';
  setHelpSection: (s: 'suporte' | 'biblioteca' | 'parceiros' | 'simulador') => void;
  setTab: (t: 'processo' | 'documentos' | 'custos' | 'biblioteca' | 'simulador' | 'financeiro' | 'suporte' | 'dados') => void;
  canAccessSimulator: boolean;
  setCalendlyOpen: (open: boolean) => void;
  setLawOpen: (open: boolean) => void;
  empresa: EmpresaConfig;
  client: Client | null;
  resolvedClient: Client | null;
  userProfile: UserProfile | null;
  activeCase: Case | null;
  activeDocs: CaseDocument[];
  portalChatMessages: CommunicationLog[];
  appointments: Appointment[];
  deadlines: Deadline[];
  legalSources: LegalSource[];
  visaCategories: VisaCategory[];
  visaRequirements: VisaRequirement[];
  partnersPublic: PartnerPublic[];
  dependents: Dependent[];
  onNavigate: (route: string) => void;
  subTabMotionProps: Record<string, any>;
}

export const PortalAjudaTab: React.FC<PortalAjudaTabProps> = ({
  helpSection,
  setHelpSection,
  setTab,
  canAccessSimulator,
  setCalendlyOpen,
  setLawOpen,
  empresa,
  client,
  resolvedClient,
  userProfile,
  activeCase,
  activeDocs,
  portalChatMessages,
  appointments,
  deadlines,
  legalSources,
  visaCategories,
  visaRequirements,
  partnersPublic,
  dependents,
  onNavigate,
  subTabMotionProps,
}) => {
  const { locale } = useLanguage();
  const t = getPortalTabsCopy(locale).ajuda;
  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label={t.tablistAria}
        data-testid="portal-help-subtabs"
        className="flex items-center gap-1 border-b border-[#E5E7EB] dark:border-[#1E293B] overflow-x-auto no-print"
      >
        {(
          [
            { id: 'suporte', label: t.subSupport },
            { id: 'biblioteca', label: t.subLibrary },
            { id: 'parceiros', label: t.subPartners },
            ...(canAccessSimulator ? [{ id: 'simulador' as const, label: t.subSimulator }] : []),
          ] as Array<{ id: 'suporte' | 'biblioteca' | 'parceiros' | 'simulador'; label: string }>
        ).map((sec) => {
          const active = helpSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setHelpSection(sec.id);
                if (sec.id === 'biblioteca') setTab('biblioteca');
                else if (sec.id === 'simulador') setTab('simulador');
                else setTab('suporte');
              }}
              className={`relative px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'text-[#0B1628] dark:text-white'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
              }`}
            >
              {sec.label}
              {active && (
                <motion.span
                  layoutId="portal-help-subtab-indicator"
                  transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                  className="absolute bottom-0 inset-x-0 h-[2px] bg-[#0F3D91] dark:bg-[#60A5FA] rounded-t"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={helpSection}
          data-testid={`portal-help-panel-${helpSection}`}
          {...subTabMotionProps}
        >
          {helpSection === 'suporte' && (
            <div className="space-y-5">
              <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#070E1C] dark:text-white">
                    {t.supportHeading}
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                    {t.supportSubtitle}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCalendlyOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#070E1C] dark:bg-[#0F3D91] text-xs font-semibold text-white hover:opacity-95"
                  >
                    <Calendar className="w-4 h-4 text-[#C9A86A]" />
                    {t.scheduleBtn}
                  </button>
                  <a
                    href={buildWhatsAppUrl(
                      empresa.whatsapp,
                      t.whatsappGreeting(client?.nomeCompleto || userProfile?.nome || ''),
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {t.whatsappBtn}
                  </a>
                  <button
                    type="button"
                    onClick={() => setLawOpen(true)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#111B2E] text-xs font-semibold text-[#070E1C] dark:text-white hover:bg-[#F7F8FA] dark:hover:bg-[#16233B]"
                  >
                    <BookOpen className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
                    {t.understandLawBtn}
                  </button>
                </div>
              </div>

              {client && userProfile && (
                <QuickConsultantChat
                  mode="embedded"
                  clientId={client.id}
                  caseId={activeCase?.id}
                  remetenteUid={userProfile.uid}
                  autorNome={client.nomeCompleto || userProfile.nome || 'Cliente'}
                  docs={activeDocs}
                  caseTitle={activeCase?.titulo}
                  sharedMessages={portalChatMessages}
                />
              )}

              <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-3.5">
                <h3 className="text-base font-bold text-[#070E1C] dark:text-white">{t.meetingsHeading}</h3>
                {appointments.length === 0 && deadlines.length === 0 ? (
                  <p className="text-sm text-[#475569] dark:text-slate-400">{t.meetingsEmpty}</p>
                ) : (
                  <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
                    {appointments.map((apt) => (
                      <div key={apt.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-[#070E1C] dark:text-white">{apt.titulo}</p>
                          <p className="text-xs font-mono text-[#475569] dark:text-slate-400 tabular-nums">
                            {formatDateTimeBR(apt.dataHoraInicio)} · <span className="font-sans">{apt.status}</span>
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <a
                            href={buildGoogleCalendarUrl({ title: apt.titulo, startIso: apt.dataHoraInicio })}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#111B2E] text-xs font-semibold text-[#070E1C] dark:text-white hover:bg-[#F7F8FA] dark:hover:bg-[#16233B]"
                          >
                            {t.googleCalendar}
                          </a>
                          <button
                            type="button"
                            onClick={() => downloadIcsFile({ title: apt.titulo, startIso: apt.dataHoraInicio })}
                            className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] text-xs font-semibold text-[#070E1C] dark:text-white hover:bg-white dark:hover:bg-[#16233B]"
                          >
                            {t.downloadIcs}
                          </button>
                        </div>
                      </div>
                    ))}
                    {deadlines.map((dl) => (
                      <div key={dl.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-[#070E1C] dark:text-white">{dl.titulo}</p>
                          <p className="text-xs font-mono text-[#475569] dark:text-slate-400 tabular-nums">
                            <span className="font-sans">{dl.tipo}</span> · {t.dueDatePrefix} {formatDateBR(dl.dataLimite)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => downloadIcsFile({ title: dl.titulo, startIso: dl.dataLimite })}
                          className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] text-xs font-semibold text-[#070E1C] dark:text-white hover:bg-white dark:hover:bg-[#16233B]"
                        >
                          {t.downloadIcs}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {helpSection === 'biblioteca' && (
            <PortalBibliotecaLegal
              legalSources={legalSources}
              visaCategories={visaCategories}
              visaRequirements={visaRequirements}
              activeCase={activeCase}
            />
          )}

          {helpSection === 'parceiros' && (
            <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-6">
              <CuratedPartnerNetwork
                locale={locale}
                whatsapp={empresa.whatsapp}
                compact
                onNavigate={onNavigate}
              />

              {partnersPublic.length > 0 && (
                <div className="pt-5 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-3.5">
                  <div className="flex items-center gap-2">
                    <Handshake className="w-4 h-4 text-[#9A7B3E] dark:text-[#C9A86A]" />
                    <h3 className="text-sm font-bold text-[#070E1C] dark:text-white">
                      {t.activePartnersHeading(partnersPublic.length)}
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {partnersPublic.map((p) => (
                      <div key={p.id} className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
                        <p className="text-xs font-semibold text-[#9A7B3E] dark:text-[#C9A86A]">{p.categoria} · {p.pais}</p>
                        <p className="text-sm font-bold text-[#070E1C] dark:text-white mt-1">{p.nome}</p>
                        <p className="text-xs text-[#475569] dark:text-slate-400 mt-1 leading-relaxed">
                          {localizePartnerPublicDescription(p.descricaoPublica, p.nome, locale)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {helpSection === 'simulador' && canAccessSimulator && (
            <SermigSimulator
              mode="client"
              visaCategories={visaCategories}
              visaRequirements={visaRequirements}
              empresa={empresa}
              client={resolvedClient}
              activeCase={activeCase}
              dependents={dependents}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
