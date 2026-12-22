import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, Eye, FileSignature } from 'lucide-react';
import type {
  Case,
  CaseDocument,
  Client,
  Dependent,
  GeneratedDocument,
  UserProfile,
  ViabilityAssessment,
  VisaRequirement,
} from '../../types/domain';
import { formatSignatureHashShort, getSignatureMethodLabel } from '../../utils/contractSignature';
import { lazyWithRetry } from '../../utils/dynamicImportRecovery';
import { formatDateBR, formatDateTimeBR } from '../../utils/formatters';
import { getSignatureDocTypeMeta, type summarizeClientSignatureQueue } from '../../utils/multiDocumentPackage';
import { ExtraDocumentsLegalizationSection } from '../shared/ExtraDocumentsLegalizationSection';
import { SecureDocumentUploadSection } from './SecureDocumentUploadSection';

const ProfileIdentityDocumentsCard = lazyWithRetry(() =>
  import('../ProfileIdentityDocumentsCard').then((m) => ({
    default: m.ProfileIdentityDocumentsCard,
  })),
);

interface PortalDocumentosTabProps {
  docsSection: 'checklist' | 'extras' | 'oficiais' | 'identidade';
  setDocsSection: (s: 'checklist' | 'extras' | 'oficiais' | 'identidade') => void;
  setHelpSection: (s: 'suporte' | 'biblioteca' | 'parceiros' | 'simulador') => void;
  setTab: (t: 'processo' | 'documentos' | 'custos' | 'biblioteca' | 'simulador' | 'financeiro' | 'suporte' | 'dados') => void;
  setLawOpen: (open: boolean) => void;
  client: Client | null;
  activeCase: Case | null;
  activeDocs: CaseDocument[];
  dependents: Dependent[];
  visaRequirements: VisaRequirement[];
  userProfile: UserProfile;
  identityDocs: unknown[];
  genDocs: GeneratedDocument[];
  filteredGenDocs: GeneratedDocument[];
  releasedAssessments: ViabilityAssessment[];
  signatureQueue: ReturnType<typeof summarizeClientSignatureQueue>;
  thermo: { faltantesObrigatorios: number };
  officialDocSearch: string;
  setOfficialDocSearch: (v: string) => void;
  officialDocStatusFilter: 'todos' | 'pendentes' | 'assinados';
  setOfficialDocStatusFilter: (v: 'todos' | 'pendentes' | 'assinados') => void;
  setViewingGenDoc: (doc: GeneratedDocument) => void;
  setSigningGenDoc: (doc: GeneratedDocument) => void;
  refreshPortalSilent: () => Promise<void>;
  handleExportProgressoPdf: () => Promise<void>;
  handleExportDiagnosticoPdf: () => void | Promise<void>;
  pdfBusy: string | null;
  subTabMotionProps: Record<string, any>;
}

export const PortalDocumentosTab: React.FC<PortalDocumentosTabProps> = ({
  docsSection,
  setDocsSection,
  setHelpSection,
  setTab,
  setLawOpen,
  client,
  activeCase,
  activeDocs,
  dependents,
  visaRequirements,
  userProfile,
  identityDocs,
  genDocs,
  filteredGenDocs,
  releasedAssessments,
  signatureQueue,
  thermo,
  officialDocSearch,
  setOfficialDocSearch,
  officialDocStatusFilter,
  setOfficialDocStatusFilter,
  setViewingGenDoc,
  setSigningGenDoc,
  refreshPortalSilent,
  handleExportProgressoPdf,
  handleExportDiagnosticoPdf,
  pdfBusy,
  subTabMotionProps,
}) => {
  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Categorias de documentos do portal"
        data-testid="portal-docs-subtabs"
        className="flex items-center gap-1 border-b border-[#E5E7EB] dark:border-[#1E293B] overflow-x-auto no-print"
      >
        {(
          [
            {
              id: 'checklist',
              label: 'Checklist do Visto',
              count: thermo.faltantesObrigatorios > 0 ? thermo.faltantesObrigatorios : undefined,
            },
            {
              id: 'extras',
              label: 'Diplomas & Outros Docs',
              count:
                (client?.documentosExtrasPlanejados || []).length > 0
                  ? (client?.documentosExtrasPlanejados || []).length
                  : undefined,
            },
            {
              id: 'oficiais',
              label: 'Contratos & Pareceres',
              count: signatureQueue.pendingCount > 0 ? signatureQueue.pendingCount : undefined,
            },
            {
              id: 'identidade',
              label: 'Meus Docs ID (Câmera)',
              count: identityDocs.length > 0 ? identityDocs.length : undefined,
            },
          ] as const
        ).map((sub) => {
          const active = docsSection === sub.id;
          return (
            <button
              key={sub.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setDocsSection(sub.id)}
              className={`relative px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                active
                  ? 'text-[#0B1628] dark:text-white'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
              }`}
            >
              {sub.label}
              {sub.count !== undefined ? ` (${sub.count})` : ''}
              {active && (
                <motion.span
                  layoutId="portal-docs-subtab-indicator"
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
          key={docsSection}
          data-testid={`portal-docs-panel-${docsSection}`}
          {...subTabMotionProps}
        >
          {docsSection === 'checklist' && (
            <SecureDocumentUploadSection
              client={client}
              activeCase={activeCase}
              docs={activeDocs}
              dependents={dependents}
              visaRequirements={visaRequirements}
              userProfile={userProfile}
              onDocumentUploaded={refreshPortalSilent}
              onOpenBiblioteca={() => {
                setHelpSection('biblioteca');
                setTab('biblioteca');
              }}
              onOpenLaw={() => setLawOpen(true)}
              onExportPdf={handleExportProgressoPdf}
              pdfBusy={pdfBusy === 'progresso' ? 'progresso' : pdfBusy === 'diagnostico' ? 'diagnostico' : pdfBusy === 'orcamento' ? 'orcamento' : null}
            />
          )}

          {docsSection === 'extras' && client && (
            <ExtraDocumentsLegalizationSection
              mode="client"
              client={client}
              role="cliente"
              dependents={dependents}
              activeCase={activeCase}
              caseDocuments={activeDocs}
              isMercosulRoute={
                !activeCase ||
                activeCase.visaCategoryId === 'visa_15_mercosul' ||
                (activeCase.titulo || '').toLowerCase().includes('mercosul')
              }
              canEdit
              onRefresh={refreshPortalSilent}
            />
          )}

          {docsSection === 'oficiais' && (
            <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B1628] dark:text-white">
                    Contratos, Recibos &amp; Pareceres ({genDocs.length + releasedAssessments.length})
                  </h2>
                  {signatureQueue.totalActive > 0 && (
                    <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                      Assinaturas: {signatureQueue.signedCount}/{signatureQueue.totalActive} concluídas ({signatureQueue.progressPct}%)
                      {signatureQueue.pendingCount > 0 ? ` · ${signatureQueue.pendingCount} pendente(s)` : ' · Tudo assinado'}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {signatureQueue.nextPendingDoc && (
                    <button
                      type="button"
                      onClick={() => setSigningGenDoc(signatureQueue.nextPendingDoc!)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1628] dark:bg-[#3B82F6] text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap"
                    >
                      <FileSignature className="w-3.5 h-3.5 text-[#C9A86A] dark:text-white" />
                      {signatureQueue.pendingCount > 1
                        ? `Assinar pendentes (${signatureQueue.pendingCount})`
                        : getSignatureDocTypeMeta(signatureQueue.nextPendingDoc.tipo).actionLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void refreshPortalSilent()}
                    className="px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-white dark:hover:bg-[#192842]"
                  >
                    Atualizar
                  </button>
                </div>
              </div>

              {genDocs.length === 0 && releasedAssessments.length === 0 ? (
                <p className="text-sm text-[#475569] dark:text-slate-400 py-4">
                  Nenhum contrato ou parecer oficial liberado ainda. Assim que a equipe emitir, aparecerá aqui para leitura e assinatura eletrônica.
                </p>
              ) : (
                <>
                  {genDocs.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="search"
                          value={officialDocSearch}
                          onChange={(e) => setOfficialDocSearch(e.target.value)}
                          placeholder="Buscar por título, tipo (Recibo, Contrato, Procuração) ou código..."
                          className="flex-1 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#0B1220] text-xs sm:text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30"
                        />
                        <div className="inline-flex rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] p-0.5 shrink-0">
                          {(
                            [
                              { id: 'todos', label: 'Todos' },
                              { id: 'pendentes', label: `Pendentes (${signatureQueue.pendingCount})` },
                              { id: 'assinados', label: `Assinados (${signatureQueue.signedCount})` },
                            ] as const
                          ).map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setOfficialDocStatusFilter(f.id)}
                              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                                officialDocStatusFilter === f.id
                                  ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white'
                                  : 'text-[#475569] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {filteredGenDocs.length === 0 ? (
                        <p className="text-xs text-[#64748B] dark:text-slate-400 py-3">
                          Nenhum documento oficial encontrado para o filtro atual.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {filteredGenDocs.map((gd) => {
                            const docMeta = getSignatureDocTypeMeta(gd.tipo);
                            const statusLabel = gd.canceladoEm ? 'Cancelado' : gd.status || 'Disponível';
                            const isSigned = gd.status === 'Assinado' || Boolean(gd.assinadoEm);
                            const hashShort = formatSignatureHashShort(gd.assinaturaHashSha256);
                            return (
                              <div
                                key={gd.id}
                                className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA]/70 dark:bg-[#0B1220] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                              >
                                <div className="space-y-0.5 min-w-0">
                                  <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                                    {docMeta.shortLabel}
                                    {' · '}
                                    <span className={isSigned ? 'text-emerald-700 dark:text-emerald-400' : gd.canceladoEm ? 'text-slate-500 dark:text-slate-400' : 'text-amber-700 dark:text-amber-400'}>
                                      {statusLabel}
                                    </span>
                                  </p>
                                  <p className="text-sm font-bold text-[#0B1628] dark:text-white break-words">{gd.titulo}</p>
                                  <p className="text-xs text-[#475569] dark:text-slate-400 font-mono tabular-nums">
                                    v{gd.versao} · {formatDateBR(gd.createdAt)}
                                    {gd.codigoVerificacao ? ` · Cód. ${gd.codigoVerificacao}` : ''}
                                  </p>
                                  {gd.assinadoEm && (
                                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium tabular-nums">
                                      Assinado em {formatDateTimeBR(gd.assinadoEm)}
                                      {gd.assinaturaMetodo ? ` · ${getSignatureMethodLabel(gd.assinaturaMetodo)}` : ''}
                                      {hashShort ? ` · SHA-256 ${hashShort}` : ''}
                                    </p>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => setViewingGenDoc(gd)}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#192842] whitespace-nowrap"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    {isSigned ? docMeta.viewSignedLabel : 'Visualizar A4'}
                                  </button>
                                  {!gd.canceladoEm && !isSigned && (
                                    <button
                                      type="button"
                                      onClick={() => setSigningGenDoc(gd)}
                                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-[#0B1628] hover:bg-[#152847] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] whitespace-nowrap"
                                    >
                                      <FileSignature className="w-3.5 h-3.5 text-[#C9A86A] dark:text-white" />
                                      {docMeta.actionLabel}
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {releasedAssessments.length > 0 && (
                    <div className="space-y-2.5 pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                      {releasedAssessments.map((va) => (
                        <div
                          key={va.id}
                          className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-bold text-[#0B1628] dark:text-white">
                              Parecer Técnico de Viabilidade · v{va.versao} ({va.notaGeral}/100)
                            </p>
                            <button
                              type="button"
                              disabled={pdfBusy !== null}
                              onClick={() => void handleExportDiagnosticoPdf()}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1628] dark:bg-[#C9A86A] text-xs font-semibold text-white dark:text-[#070E1C] hover:opacity-95 disabled:opacity-50"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Baixar Dossiê (PDF)
                            </button>
                          </div>
                          <p className="text-xs text-[#475569] dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                            {va.enquadramentoLegal}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {docsSection === 'identidade' && (
            <ProfileIdentityDocumentsCard
              userProfile={userProfile}
              title="Documentos Escaneados via Câmera & Identificação"
              subtitle="Passaporte, RG, CNH e outros documentos capturados pelo celular ou enviados para seu perfil."
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
