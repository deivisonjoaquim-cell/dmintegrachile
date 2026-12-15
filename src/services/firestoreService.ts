import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  createDeduplicatedRecoveryRunner,
  isPermissionDeniedLike,
  shouldRetryPermissionError,
  shouldSuppressPermissionError,
} from '../utils/firestorePermissionRecovery';
import { shouldWriteUserClientLinkDoc } from '../utils/authSyncState';
import {
  clearQuotaCooldown,
  hasCompletedSeedVersion,
  isCacheFresh,
  isQuotaCooldownActive,
  isQuotaExceededError,
  loadStaffWorkspaceCache,
  markCompletedSeedVersion,
  markQuotaExceeded,
  PORTAL_DATA_CACHE_TTL_MS,
  PUBLIC_CATALOG_CACHE_TTL_MS,
  safeGetDoc,
  safeGetDocs,
  saveStaffWorkspaceCache,
  SEED_SCHEMA_VERSION,
  STAFF_WORKSPACE_CACHE_TTL_MS,
} from '../utils/firestoreQuotaGuard';
import {
  applyWorkspaceDocumentDelete,
  applyWorkspaceDocumentUpsert,
  createDirtyCollectionTracker,
  mergePartialWorkspaceCollections,
  type WorkspaceCollectionKey,
  type WorkspaceDataShape,
} from '../utils/workspaceCacheSync';
import {
  clearAdminVerificationCache,
  executeValidatedAdminWrite,
  isPrimaryAdminEmail,
  verifyAndEnsureAdminAccess,
} from './adminSecurityService';
import {
  devE2eDeleteDocument,
  devE2eSaveDocument,
  getDevE2eDataset,
  isDevE2eActive,
  subscribeDevE2eChanges,
} from '../utils/devE2eBridge';
import { sanitizeDiagnosticLeadPayload } from '../utils/firestorePayloads';
import {
  buildUnlinkedLeadPatchAfterCaseDelete,
  buildUnlinkedLeadPatchAfterClientDelete,
  collectClientCascadeDeletionPlan,
  evaluateUserCleanupAfterClientDelete,
  purgeCaseFromWorkspaceSnapshot,
  purgeClientFromWorkspaceSnapshot,
  shouldRetryDiagnosticLeadAsFreshCreate,
} from '../utils/clientCascadeCleanup';
import {
  BRAND_ASSETS,
  isLegacyOrBrokenBrandUrl,
  resolveOfficialBrandUrl,
} from '../constants/brandAssets';
import { sanitizeClientAiError } from '../utils/aiClient';
import { reportAiClientOutcome } from '../utils/aiHealthMonitor';
import {
  computeAiCacheKey,
  getAiCachedResponse,
  setAiCachedResponse,
} from '../utils/aiIndexedDbCache';
import {
  DEFAULT_CONTRATO_TEMPLATE,
  DEFAULT_DIAGNOSTIC_RULE_VERSION,
  DEFAULT_EMPRESA_CONFIG,
  SEED_DOCUMENT_TEMPLATES,
  SEED_LEGAL_SOURCES,
  SEED_MESSAGE_TEMPLATES,
  SEED_PARTNERS,
  SEED_SITE_CONTENT,
  SEED_VISA_CATEGORIES,
  SEED_VISA_REQUIREMENTS,
} from '../data/seeds';
import type {
  Appointment,
  AuditLog,
  BancarioConfig,
  Budget,
  Case,
  CaseDocument,
  CaseFinancialSummary,
  Client,
  ClientTestimonial,
  CommunicationLog,
  Deadline,
  Dependent,
  DiagnosticAnswers,
  DiagnosticRuleVersion,
  DiagnosticSession,
  DocumentTemplate,
  EmpresaConfig,
  FinancialRecord,
  GeneratedDocument,
  Lead,
  LeadRuleHistoryEntry,
  LegalSource,
  MediaAsset,
  MessageTemplate,
  PaidConsultancyModality,
  Partner,
  PartnerProposal,
  PartnerProposalStatus,
  PartnerPublic,
  SiteContent,
  Task,
  UserProfile,
  UserRole,
  ViabilityAssessment,
  VisaCategory,
  VisaRequirement,
} from '../types/domain';
import { registrarAuditoria } from '../utils/audit';
import { computeLeadPriorityAndTemperature, runDiagnosticEngine } from '../utils/diagnosticEngine';
import {
  normalizeCollectionWritePayload,
  sanitizeFirestoreData,
  validateBancarioConfigPayload,
  validateEmpresaConfigPayload,
} from '../utils/firestoreUtils';
import { buildOfficialLegalCatalogDiff, mergeWithOfficialSeedCatalog } from '../utils/legalSync';
import {
  loadRuleEngineSnapshotSync,
  removePartnerFromOfflineSnapshot,
  saveRuleEngineSnapshot,
  type CatalogSyncSource,
  type PendingOfflineDiagnostic,
  type RuleEngineDecisionLog,
} from '../utils/offlineRuleEngineStore';
import {
  buildLinkedProposalUnlinkPatches,
  filterActivePartners,
  findOrphanOrHiddenPublicPartnerIds,
  isPartnerPubliclyVisible,
  resolvePublicPartnersFromCloud,
  shouldSeedInitialPartners,
} from '../utils/partnerCatalogSync';
import {
  normalizePartnerProposalRecord,
  normalizePartnerProposalStatus,
} from '../utils/partnerAdminMetrics';
import { needsUserClientLinkSync } from '../utils/clientPortalPatches';
import { reportAppError } from './errorService';

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function stripUndefined<T>(val: T): T {
  return sanitizeFirestoreData(val);
}

function isEffectiveAdmin(role?: UserRole): boolean {
  return role === 'admin' || isPrimaryAdminEmail(auth.currentUser?.email);
}

// =============================================================================
// Public Readers (Safe without login)
// =============================================================================
const LEGACY_IMAGE_REPLACEMENTS: Record<string, string> = {
  '/src/assets/images/quem_somos_founder_1794944012517.jpg': '/src/assets/images/quem_somos_founder_1794993847940.jpg',
  '/src/assets/images/hero_santiago_andes_1794944011226.jpg': '/src/assets/images/hero_santiago_twilight_1795635432589.jpg',
  '/src/assets/images/about_consultoria_office_1794944011861.jpg': '/src/assets/images/relocation_lifestyle_chile_1795635433413.jpg',
  '/src/assets/images/about_consultoria_office_1794997278170.jpg': '/src/assets/images/relocation_lifestyle_chile_1795635433413.jpg',
  '/src/assets/images/service_relocation_chile_1794944013551.jpg': '/src/assets/images/consultancy_atelier_desk_1795635434902.jpg',
  '/src/assets/images/service_relocation_chile_1794997277886.jpg': '/src/assets/images/consultancy_atelier_desk_1795635434902.jpg',
};
const LEGACY_FORMACAO_VALUES = new Set([
  'Especialização em Direito Migratório Comparado Brasil–Chile, Gestão de Mobilidade Global e Conformidade LGPD.',
  'Especialização em Direito Migratório Comparado Brasil–Chile e Gestão de Mobilidade Internacional.',
]);
const CURRENT_FORMACAO_TITULO = 'Formação Acadêmica e Qualificação Jurídica';
const CURRENT_FORMACAO_TEXT =
  'Bacharel em Direito (Graduação de Nível Superior)\nEspecialista (Pós-graduação Lato Sensu) em Direito Penal e Processo Penal\nSólida base jurídica com foco em legislação penal, conformidade normativa e análise processual.';
const LEGACY_EXPERIENCIA_VALUES = new Set([
  'Mais de 8 anos conduzindo processos de Residência Temporal, Acordo Mercosul, Reunificação Familiar e Relocation Executivo em Santiago.',
  'Assessoria completa em Residência Temporal, Acordo Mercosul, Residência Definitiva e Relocation em Santiago.',
]);
const CURRENT_EXPERIENCIA_TITULO = 'Especialização e Escopo de Atuação';
const CURRENT_EXPERIENCIA_TEXT =
  'Com base e atendimento no Brasil, prestamos assessoria completa e fundamentada na legislação migratória vigente para trâmites de Residência Temporal, Acordo Mercosul, Reunificação Familiar e Relocation em qualquer região do Chile.\nAtuação pautada pela análise criteriosa de requisitos, preparação documental prévia à mudança e mitigação de riscos administrativos.';
const LEGACY_ENDERECO_CIDADES = new Set([
  'Santiago, Chile · Atendimento Brasil & Chile',
  'Brasil · Atendimento para todo o Chile',
  'Atendimento em todo Brasil',
  'Atendimento em todo o Brasil',
]);
const CURRENT_ENDERECO_CIDADE = 'Atendimento online para todo o Brasil e suporte para todo o Chile';
const LEGACY_RAZAO_SOCIAIS = new Set([
  'D&M Integra Consultoria Ltda. · CNPJ/RUT a configurar',
  'Atuação como Pessoa Física · Marca própria D&M Integra Chile',
]);
const LEGACY_RESPONSAVEIS_TECNICOS = new Set([
  'Equipe Técnica D&M Integra Chile',
  'Deivison Joaquim — Diretor Técnico · D&M Integra Chile',
]);
const LEGACY_DIRETOR_NOMES = new Set(['Deivison Joaquim', 'Diretor Técnico']);
const LEGACY_DIRETOR_CARGOS = new Set(['Diretor Técnico']);
const LEGACY_TERMO_LGPD_LINES = [
  '1. Controlador: D&M Integra Chile – Relocation & Assessoria.',
  'CONTROLADOR: D&M Integra Chile – Relocation & Assessoria (atuação profissional como Pessoa Física sob marca própria), representada por seu Diretor Técnico.',
];
const CURRENT_TERMO_LGPD_LINE =
  'CONTROLADOR: Deivison Luiz de Souza Joaquim, pessoa física, Bacharel em Direito, inscrito no CPF 091.201.117-38, atuando como representante da D&M Integra Chile – Relocation & Assessoria.';

function isLegacyDefaultContractText(text?: string): boolean {
  if (typeof text !== 'string' || !text.trim()) return true;
  return (
    text.includes('inscrita sob CNPJ/RUT {{empresa_doc}}') ||
    text.includes('Nota interna de conformidade: Revisar com advogado antes do uso.') ||
    text.includes('CONTRATADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}}, atuando como Pessoa Física')
  );
}

function isLegacyQuemSomosTimeline(items?: EmpresaConfig['quemSomosMarcoHistorico']): boolean {
  if (!Array.isArray(items) || items.length === 0) return true;
  return items.some(
    (item) =>
      item?.ano?.trim() === '2018' ||
      (item?.titulo || '').includes('Início da atuação na ponte Brasil–Chile') ||
      (item?.descricao || '').includes('profissionais e famílias brasileiras em Santiago'),
  );
}

function normalizeEmpresaConfig(data: Partial<EmpresaConfig>): EmpresaConfig {
  const textoContratoPadrao = isLegacyDefaultContractText(data.textoContratoPadrao)
    ? DEFAULT_CONTRATO_TEMPLATE
    : data.textoContratoPadrao || DEFAULT_EMPRESA_CONFIG.textoContratoPadrao;

  let termoLgpd = data.termoLgpd || DEFAULT_EMPRESA_CONFIG.termoLgpd;
  if (typeof data.termoLgpd === 'string') {
    const matchedLine = LEGACY_TERMO_LGPD_LINES.find((line) => data.termoLgpd!.includes(line));
    if (matchedLine) {
      termoLgpd = data.termoLgpd.replace(matchedLine, CURRENT_TERMO_LGPD_LINE);
    }
  }

  const normalized: EmpresaConfig = {
    ...DEFAULT_EMPRESA_CONFIG,
    ...data,
    logoUrl: resolveOfficialBrandUrl(data.logoUrl, 'light'),
    logoDarkUrl: resolveOfficialBrandUrl(data.logoDarkUrl, 'dark'),
    faviconUrl: resolveOfficialBrandUrl(data.faviconUrl, 'favicon'),
    razao_social_cnpj_rut:
      !data.razao_social_cnpj_rut || LEGACY_RAZAO_SOCIAIS.has(data.razao_social_cnpj_rut)
        ? DEFAULT_EMPRESA_CONFIG.razao_social_cnpj_rut
        : data.razao_social_cnpj_rut,
    responsavel_tecnico:
      !data.responsavel_tecnico || LEGACY_RESPONSAVEIS_TECNICOS.has(data.responsavel_tecnico)
        ? DEFAULT_EMPRESA_CONFIG.responsavel_tecnico
        : data.responsavel_tecnico,
    diretorTecnicoNome:
      !data.diretorTecnicoNome || LEGACY_DIRETOR_NOMES.has(data.diretorTecnicoNome.trim())
        ? DEFAULT_EMPRESA_CONFIG.diretorTecnicoNome
        : data.diretorTecnicoNome,
    diretorTecnicoCargo:
      !data.diretorTecnicoCargo || LEGACY_DIRETOR_CARGOS.has(data.diretorTecnicoCargo.trim())
        ? DEFAULT_EMPRESA_CONFIG.diretorTecnicoCargo
        : data.diretorTecnicoCargo,
    diretorTecnicoDocumento:
      !data.diretorTecnicoDocumento || !data.diretorTecnicoDocumento.trim()
        ? DEFAULT_EMPRESA_CONFIG.diretorTecnicoDocumento
        : data.diretorTecnicoDocumento,
    endereco_cidade:
      !data.endereco_cidade || LEGACY_ENDERECO_CIDADES.has(data.endereco_cidade.trim())
        ? CURRENT_ENDERECO_CIDADE
        : data.endereco_cidade,
    quemSomosMarcoHistorico: isLegacyQuemSomosTimeline(data.quemSomosMarcoHistorico)
      ? DEFAULT_EMPRESA_CONFIG.quemSomosMarcoHistorico
      : data.quemSomosMarcoHistorico,
    textoContratoPadrao,
    termoLgpd,
    layoutConfig: {
      ...(DEFAULT_EMPRESA_CONFIG.layoutConfig || {}),
      ...(data.layoutConfig || {}),
    },
  };
  if (data.siteDraft) {
    normalized.siteDraft = normalizeSiteContentAssets(data.siteDraft);
  } else {
    delete normalized.siteDraft;
  }
  return sanitizeFirestoreData(normalized);
}

function getUpgradedDocumentTemplate(tpl: Partial<DocumentTemplate>): Partial<DocumentTemplate> | null {
  const html = typeof tpl.conteudoHtml === 'string' ? tpl.conteudoHtml : '';
  if (!html) return null;

  const seedMatch = (id: string) => SEED_DOCUMENT_TEMPLATES.find((s) => s.id === id) || null;
  const legacyMarkersById: Record<string, string[]> = {
    doc_contrato: [
      'inscrita sob CNPJ/RUT {{empresa_doc}}',
      'Nota interna de conformidade: Revisar com advogado antes do uso.',
      'CLÁUSULA 7ª – DA ASSINATURA ELETRÔNICA E DO FORO',
      'CONTRATADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}}, atuando como Pessoa Física',
    ],
    doc_recibo: [
      'CNPJ/RUT: {{empresa_doc}}',
      'RECIBO DE PAGAMENTO\n\nRecebemos de {{cliente_nome}}, inscrito(a)',
      'RECEBEDOR(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}}',
    ],
    doc_orcamento: [
      'ORÇAMENTO DE ASSESSORIA MIGRATÓRIA\n\nCliente: {{cliente_nome}}',
      'CONTRATADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — {{empresa_nome}} ({{empresa_doc}})',
    ],
    doc_relacao_priorizada: [
      'RELAÇÃO PRIORIZADA DE EMISSÃO DOCUMENTAL\n\nTitular: {{cliente_nome}}\nProcesso:',
      'RESPONSÁVEL TÉCNICO: {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — {{empresa_nome}}.',
    ],
    doc_termo_sermig: [
      'TERMO DE CIÊNCIA OPERACIONAL – SERMIG CHILE\n\nEu, {{cliente_nome}}',
      'CONTRATADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — {{empresa_nome}} ({{empresa_doc}}).',
    ],
    doc_carta_apresentacao: [
      'Presentación de antecedentes de {{cliente_nome}}, nacionalidad brasileña',
      'REFERENCIA: Solicitud de {{objeto_servico}} conforme a la Ley Nº 21.325 y Decreto Supremo Nº 177/2022.\n',
    ],
    doc_aditivo: [
      'CONTRATADA {{empresa_nome}} acordam',
      'TERMO ADITIVO AO CONTRATO DE CONSULTORIA MIGRATÓRIA\n\nPelo presente instrumento, CONTRATANTE',
      'CONTRATADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}}, atuando sob a marca',
    ],
    doc_procuracao_simples: [
      'autorizo {{empresa_nome}} ({{empresa_responsavel}})',
      'AUTORIZAÇÃO OPERACIONAL DE ACOMPANHAMENTO ADMINISTRATIVO\n\nEu, {{cliente_nome}}',
      'OUTORGADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}}, atuando como Pessoa Física',
    ],
    doc_declaracao_residencia: [
      'DECLARACIÓN SIMPLE DE APOYO / RESIDENCIA EN CHILE\n\nYo, [preencher',
      'BENEFICIARIO(A): {{cliente_nome}}, nacionalidad {{cliente_nacionalidade}}, Pasaporte Nº {{cliente_passaporte}}.\n',
    ],
    doc_termo_lgpd: [
      'Controlador: {{empresa_nome}} ({{empresa_doc}})',
      'TERMO DE CONSENTIMENTO LGPD – LEI Nº 13.709/2018\n\nTitular: {{cliente_nome}}',
      'CONTROLADOR: {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — Marca {{empresa_nome}} ({{empresa_doc}})',
    ],
    doc_encerramento: [
      'TERMO DE ENCERRAMENTO DE ASSESSORIA E QUITAÇÃO\n\nDeclaramos concluída',
      'CONTRATADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — {{empresa_nome}} ({{empresa_doc}})',
    ],
    doc_notificacao_pendencia: [
      'NOTIFICAÇÃO DE PENDÊNCIA DOCUMENTAL\n\nPrezado(a) {{cliente_nome}}',
      'EMISSOR: {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — {{empresa_nome}} ({{empresa_doc}}).',
    ],
    doc_checklist_personalizado: [
      'CHECKLIST PERSONALIZADO – {{objeto_servico}}\n\nCliente: {{cliente_nome}}',
      'DIREÇÃO TÉCNICA: {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — {{empresa_nome}}.',
    ],
  };

  for (const seed of SEED_DOCUMENT_TEMPLATES) {
    if (tpl.id === seed.id || tpl.codigo === seed.codigo) {
      const markers = legacyMarkersById[seed.id] || [];
      if (markers.some((m) => html.includes(m)) && tpl.versaoModelo !== '3.0') {
        const matched = seedMatch(seed.id);
        if (matched) {
          return {
            titulo: matched.titulo,
            conteudoHtml: matched.conteudoHtml,
            notaInterna: matched.notaInterna,
            requerAssinaturaDiretor: matched.requerAssinaturaDiretor ?? true,
            versaoModelo: matched.versaoModelo || '3.0',
          };
        }
      }
      break;
    }
  }
  return null;
}

function normalizeDocumentTemplates(rows: DocumentTemplate[]): DocumentTemplate[] {
  return rows.map((row) => {
    const upgraded = getUpgradedDocumentTemplate(row);
    return upgraded ? { ...row, ...upgraded } : row;
  });
}

function normalizeSiteContentAssets(rows: SiteContent[]): SiteContent[] {
  return rows.map((row) => {
    let next = row;
    const replacementImg = next.imagemUrl ? LEGACY_IMAGE_REPLACEMENTS[next.imagemUrl] : undefined;
    if (replacementImg) {
      next = { ...next, imagemUrl: replacementImg };
    }
    if (next.secao === 'quem_somos' && next.metadados) {
      const meta = { ...next.metadados };
      let changed = false;
      const formacaoAtual = String(meta.formacao || '').trim();
      if (!formacaoAtual || LEGACY_FORMACAO_VALUES.has(formacaoAtual)) {
        meta.formacaoTitulo = String(meta.formacaoTitulo || CURRENT_FORMACAO_TITULO);
        meta.formacao = CURRENT_FORMACAO_TEXT;
        changed = true;
      }
      const experienciaAtual = String(meta.experiencia || '').trim();
      if (!experienciaAtual || LEGACY_EXPERIENCIA_VALUES.has(experienciaAtual)) {
        meta.experienciaTitulo = String(meta.experienciaTitulo || CURRENT_EXPERIENCIA_TITULO);
        meta.experiencia = CURRENT_EXPERIENCIA_TEXT;
        changed = true;
      }
      if (changed) {
        next = { ...next, metadados: meta };
      }
    }
    return next;
  });
}

export async function fetchEmpresaConfig(): Promise<EmpresaConfig> {
  try {
    const snap = await safeGetDoc(doc(db, 'config', 'empresa'));
    if (snap.exists()) {
      return normalizeEmpresaConfig(snap.data() as Partial<EmpresaConfig>);
    }
    return DEFAULT_EMPRESA_CONFIG;
  } catch {
    return DEFAULT_EMPRESA_CONFIG;
  }
}

export async function fetchSiteContentPublic(): Promise<SiteContent[]> {
  try {
    const q = query(collection(db, 'siteContent'), where('ativo', '==', true), limit(60));
    const snap = await safeGetDocs(q);
    if (snap.empty) return SEED_SITE_CONTENT;
    const rows = normalizeSiteContentAssets(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SiteContent, 'id'>) })),
    );
    return rows.sort((a, b) => a.ordem - b.ordem);
  } catch {
    return SEED_SITE_CONTENT;
  }
}

export async function fetchAllSiteContentStaff(): Promise<SiteContent[]> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    return SEED_SITE_CONTENT;
  }
  try {
    const snap = await safeGetDocs(query(collection(db, 'siteContent'), limit(80)));
    if (snap.empty) return SEED_SITE_CONTENT;
    const rows = normalizeSiteContentAssets(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SiteContent, 'id'>) })),
    );
    return rows.sort((a, b) => a.ordem - b.ordem);
  } catch (err) {
    if (isQuotaExceededError(err)) {
      const cached = loadRuleEngineSnapshotSync();
      if (cached.siteContent.length > 0) return cached.siteContent;
      return SEED_SITE_CONTENT;
    }
    handleFirestoreError(err, OperationType.LIST, 'siteContent');
  }
}

export async function fetchPartnersPublic(): Promise<PartnerPublic[]> {
  try {
    const q = query(
      collection(db, 'partnersPublic'),
      where('recomendadoAosClientes', '==', true),
      where('statusHomologacao', '==', 'Ativo/Indicado'),
      limit(120),
    );
    const snap = await safeGetDocs(q);
    const firestorePartners = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PartnerPublic, 'id'>),
    }));
    // Confia integralmente no estado da nuvem (inclusive se vazio):
    // nunca ressuscita parceiros excluídos ou desativados no painel administrativo.
    return resolvePublicPartnersFromCloud({
      firestorePartners,
      cloudSucceeded: true,
    });
  } catch {
    const cached = loadRuleEngineSnapshotSync();
    return resolvePublicPartnersFromCloud({
      firestorePartners: [],
      cloudSucceeded: false,
      cachedPartners: cached.source === 'nuvem' || cached.source === 'cache_local' ? cached.partnersPublic : null,
      fallbackSeeds: SEED_PARTNERS.filter((p) => p.full.recomendadoAosClientes).map((p) => p.pub),
    });
  }
}

/**
 * Escuta em tempo real a coleção `partnersPublic` para refletir imediatamente
 * exclusões, suspensões ou ocultações de parceiros em todas as vitrines públicas e dashboards.
 */
export function subscribePartnersPublicLive(
  onData: (partners: PartnerPublic[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const q = query(
    collection(db, 'partnersPublic'),
    where('recomendadoAosClientes', '==', true),
    where('statusHomologacao', '==', 'Ativo/Indicado'),
  );
  return onSnapshot(
    q,
    (snap) => {
      const firestorePartners = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PartnerPublic, 'id'> & { deleted?: boolean; deletedAt?: string | null }),
      }));
      onData(
        resolvePublicPartnersFromCloud({
          firestorePartners,
          cloudSucceeded: true,
        }),
      );
    },
    (err) => {
      onError?.(err);
    },
  );
}

/**
 * Escuta em tempo real a coleção interna `partners` para dashboards administrativos ativos,
 * filtrando automaticamente qualquer registro marcado como excluído (`deleted` / `deletedAt`).
 */
export function subscribeActivePartnersStaffLive(
  onData: (partners: Partner[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  if (import.meta.env.DEV && isDevE2eActive()) {
    const emit = () => {
      const list = (getDevE2eDataset().partners || []) as Partner[];
      onData(filterActivePartners(list));
    };
    emit();
    return subscribeDevE2eChanges(emit);
  }
  return onSnapshot(
    collection(db, 'partners'),
    (snap) => {
      const raw = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Partner, 'id'>),
      }));
      onData(filterActivePartners(raw));
    },
    (err) => {
      onError?.(err);
    },
  );
}

const recoverClientPortalSessionOnce = createDeduplicatedRecoveryRunner(async () => {
  const currentUser = auth.currentUser;
  if (!currentUser) return false;
  await currentUser.getIdToken(true).catch(() => undefined);
  await ensureSignedInClientPortalSynced({ force: true });
  return Boolean(auth.currentUser);
});

const recoverStaffSessionOnce = createDeduplicatedRecoveryRunner(async () => {
  const currentUser = auth.currentUser;
  if (!currentUser) return false;
  await currentUser.getIdToken(true).catch(() => undefined);
  if (isPrimaryAdminEmail(currentUser.email)) {
    clearAdminVerificationCache();
    await verifyAndEnsureAdminAccess(currentUser, { force: true }).catch(() => undefined);
  }
  return Boolean(auth.currentUser);
});

/**
 * Escuta em tempo real a coleção `partnerProposals` no Firestore para o fluxo de aprovação
 * de novos parceiros ('Pendente', 'Em Análise', 'Aprovado', 'Arquivado'), normalizando
 * automaticamente eventuais status legados ('Nova', 'Aprovada', 'Recusada').
 */
export function subscribePartnerProposalsStaffLive(
  onData: (proposals: PartnerProposal[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const sortProposals = (items: PartnerProposal[]): PartnerProposal[] =>
    [...items].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  if (import.meta.env.DEV && isDevE2eActive()) {
    const emit = () => {
      const list = ((getDevE2eDataset().partnerProposals || []) as Array<
        Omit<PartnerProposal, 'status'> & { status?: string }
      >).map((item) => normalizePartnerProposalRecord(item));
      onData(sortProposals(list));
    };
    emit();
    return subscribeDevE2eChanges(emit);
  }

  if (!auth.currentUser || isQuotaCooldownActive()) {
    return () => undefined;
  }

  let disposed = false;
  let retriedAfterSync = false;
  let activeUnsub: (() => void) | null = null;

  const attach = () => {
    if (disposed || !auth.currentUser || isQuotaCooldownActive()) return;
    activeUnsub = onSnapshot(
      collection(db, 'partnerProposals'),
      (snap) => {
        const normalized = snap.docs.map((d) =>
          normalizePartnerProposalRecord({
            id: d.id,
            ...(d.data() as Omit<PartnerProposal, 'id' | 'status'> & { status?: string }),
          }),
        );
        onData(sortProposals(normalized));
      },
      (err) => {
        if (isQuotaExceededError(err)) {
          markQuotaExceeded(err instanceof Error ? err.message : String(err));
          onError?.(err);
          return;
        }
        if (shouldSuppressPermissionError(err, Boolean(auth.currentUser))) {
          return;
        }
        if (
          !disposed &&
          shouldRetryPermissionError({
            err,
            hasActiveAuthUser: Boolean(auth.currentUser),
            alreadyRetried: retriedAfterSync,
          })
        ) {
          retriedAfterSync = true;
          activeUnsub?.();
          activeUnsub = null;
          void recoverStaffSessionOnce().finally(() => {
            if (!disposed) attach();
          });
          return;
        }
        reportAppError(err, {
          source: 'live-partner-proposals',
          path: 'partnerProposals',
          operation: OperationType.LIST,
          userEmail: auth.currentUser?.email || null,
        });
        onError?.(err);
      },
    );
  };

  attach();

  return () => {
    disposed = true;
    activeUnsub?.();
    activeUnsub = null;
  };
}

/**
 * Escuta em tempo real a coleção `caseDocuments` filtrada por `clientId` no Firestore,
 * permitindo que o sistema de Alertas Críticos no topo do Portal do Cliente detecte
 * automaticamente documentos vencidos ou prestes a expirar assim que houver alteração.
 */
export function subscribeClientCaseDocumentsLive(
  clientId: string,
  onData: (docs: CaseDocument[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  if (!clientId) {
    onData([]);
    return () => undefined;
  }

  const sortDocs = (items: CaseDocument[]): CaseDocument[] =>
    [...items].sort((a, b) => (a.ordemEmissao || 0) - (b.ordemEmissao || 0));

  if (import.meta.env.DEV && isDevE2eActive()) {
    const emit = () => {
      const list = ((getDevE2eDataset().caseDocuments || []) as CaseDocument[]).filter(
        (d) => d.clientId === clientId,
      );
      onData(sortDocs(list));
    };
    emit();
    return subscribeDevE2eChanges(emit);
  }

  if (!auth.currentUser || isQuotaCooldownActive()) {
    return () => undefined;
  }

  let disposed = false;
  let retriedAfterSync = false;
  let activeUnsub: (() => void) | null = null;

  const attach = () => {
    if (disposed || !auth.currentUser || isQuotaCooldownActive()) return;
    const q = query(collection(db, 'caseDocuments'), where('clientId', '==', clientId), limit(150));
    activeUnsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<CaseDocument, 'id'>) }) as CaseDocument,
        );
        onData(sortDocs(items));
      },
      (err) => {
        if (isQuotaExceededError(err)) {
          markQuotaExceeded(err instanceof Error ? err.message : String(err));
          onError?.(err);
          return;
        }
        if (shouldSuppressPermissionError(err, Boolean(auth.currentUser))) {
          return;
        }
        if (
          !disposed &&
          shouldRetryPermissionError({
            err,
            hasActiveAuthUser: Boolean(auth.currentUser),
            alreadyRetried: retriedAfterSync,
          })
        ) {
          retriedAfterSync = true;
          activeUnsub?.();
          activeUnsub = null;
          void recoverClientPortalSessionOnce().finally(() => {
            if (!disposed) attach();
          });
          return;
        }
        console.warn(
          `[Portal] Falha na assinatura de caseDocuments para clientId=${clientId}:`,
          err instanceof Error ? err.message : String(err),
        );
        onError?.(err);
      },
    );
  };

  attach();

  return () => {
    disposed = true;
    activeUnsub?.();
    activeUnsub = null;
  };
}

const CLIENT_VISIBLE_BUDGET_STATUSES: Budget['status'][] = [
  'Enviado ao Cliente',
  'Aprovado',
  'Recusado',
  'Parcialmente Faturado',
];

/**
 * Escuta em tempo real os orçamentos enviados/aprovados de um cliente (`budgets`),
 * permitindo que propostas apareçam imediatamente no Portal do Cliente sem esperar cache.
 */
export function subscribeClientBudgetsLive(
  clientId: string,
  onData: (budgets: Budget[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  if (!clientId) {
    onData([]);
    return () => undefined;
  }

  const sortBudgets = (items: Budget[]): Budget[] =>
    [...items].sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));

  if (import.meta.env.DEV && isDevE2eActive()) {
    const emit = () => {
      const list = ((getDevE2eDataset().budgets || []) as Budget[]).filter(
        (b) => b.clientId === clientId && CLIENT_VISIBLE_BUDGET_STATUSES.includes(b.status),
      );
      onData(sortBudgets(list));
    };
    emit();
    return subscribeDevE2eChanges(emit);
  }

  if (!auth.currentUser || isQuotaCooldownActive()) {
    return () => undefined;
  }

  let disposed = false;
  let retriedAfterSync = false;
  let activeUnsub: (() => void) | null = null;

  const attach = () => {
    if (disposed || !auth.currentUser || isQuotaCooldownActive()) return;
    const q = query(
      collection(db, 'budgets'),
      where('clientId', '==', clientId),
      where('status', 'in', CLIENT_VISIBLE_BUDGET_STATUSES),
      limit(30),
    );
    activeUnsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Budget, 'id'>) }) as Budget);
        onData(sortBudgets(items));
      },
      (err) => {
        if (isQuotaExceededError(err)) {
          markQuotaExceeded(err instanceof Error ? err.message : String(err));
          onError?.(err);
          return;
        }
        if (shouldSuppressPermissionError(err, Boolean(auth.currentUser))) {
          return;
        }
        if (
          !disposed &&
          shouldRetryPermissionError({
            err,
            hasActiveAuthUser: Boolean(auth.currentUser),
            alreadyRetried: retriedAfterSync,
          })
        ) {
          retriedAfterSync = true;
          activeUnsub?.();
          activeUnsub = null;
          void recoverClientPortalSessionOnce().finally(() => {
            if (!disposed) attach();
          });
          return;
        }
        console.warn(
          `[Portal] Falha na assinatura de budgets para clientId=${clientId}:`,
          err instanceof Error ? err.message : String(err),
        );
        onError?.(err);
      },
    );
  };

  attach();

  return () => {
    disposed = true;
    activeUnsub?.();
    activeUnsub = null;
  };
}

/**
 * Escuta em tempo real contratos, procurações, recibos e termos liberados ao cliente (`generatedDocuments`).
 */
export function subscribeClientGeneratedDocumentsLive(
  clientId: string,
  onData: (docs: GeneratedDocument[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  if (!clientId) {
    onData([]);
    return () => undefined;
  }

  const sortDocs = (items: GeneratedDocument[]): GeneratedDocument[] =>
    [...items].sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));

  if (import.meta.env.DEV && isDevE2eActive()) {
    const emit = () => {
      const list = ((getDevE2eDataset().generatedDocuments || []) as GeneratedDocument[]).filter(
        (gd) => gd.clientId === clientId && gd.liberadoAoCliente === true,
      );
      onData(sortDocs(list));
    };
    emit();
    return subscribeDevE2eChanges(emit);
  }

  if (!auth.currentUser || isQuotaCooldownActive()) {
    return () => undefined;
  }

  let disposed = false;
  let retriedAfterSync = false;
  let activeUnsub: (() => void) | null = null;

  const attach = () => {
    if (disposed || !auth.currentUser || isQuotaCooldownActive()) return;
    const q = query(
      collection(db, 'generatedDocuments'),
      where('clientId', '==', clientId),
      where('liberadoAoCliente', '==', true),
      limit(60),
    );
    activeUnsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<GeneratedDocument, 'id'>) }) as GeneratedDocument,
        );
        onData(sortDocs(items));
      },
      (err) => {
        if (isQuotaExceededError(err)) {
          markQuotaExceeded(err instanceof Error ? err.message : String(err));
          onError?.(err);
          return;
        }
        if (shouldSuppressPermissionError(err, Boolean(auth.currentUser))) {
          return;
        }
        if (
          !disposed &&
          shouldRetryPermissionError({
            err,
            hasActiveAuthUser: Boolean(auth.currentUser),
            alreadyRetried: retriedAfterSync,
          })
        ) {
          retriedAfterSync = true;
          activeUnsub?.();
          activeUnsub = null;
          void recoverClientPortalSessionOnce().finally(() => {
            if (!disposed) attach();
          });
          return;
        }
        console.warn(
          `[Portal] Falha na assinatura de generatedDocuments para clientId=${clientId}:`,
          err instanceof Error ? err.message : String(err),
        );
        onError?.(err);
      },
    );
  };

  attach();

  return () => {
    disposed = true;
    activeUnsub?.();
    activeUnsub = null;
  };
}

/**
 * Escuta em tempo real parcelas e cobranças financeiras do cliente (`financialRecords`).
 */
export function subscribeClientFinancialRecordsLive(
  clientId: string,
  onData: (records: FinancialRecord[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  if (!clientId) {
    onData([]);
    return () => undefined;
  }

  const sortRecords = (items: FinancialRecord[]): FinancialRecord[] =>
    [...items].sort((a, b) => (a.vencimento || '').localeCompare(b.vencimento || ''));

  if (import.meta.env.DEV && isDevE2eActive()) {
    const emit = () => {
      const list = ((getDevE2eDataset().financialRecords || []) as FinancialRecord[]).filter(
        (r) => r.clientId === clientId,
      );
      onData(sortRecords(list));
    };
    emit();
    return subscribeDevE2eChanges(emit);
  }

  if (!auth.currentUser || isQuotaCooldownActive()) {
    return () => undefined;
  }

  let disposed = false;
  let retriedAfterSync = false;
  let activeUnsub: (() => void) | null = null;

  const attach = () => {
    if (disposed || !auth.currentUser || isQuotaCooldownActive()) return;
    const q = query(collection(db, 'financialRecords'), where('clientId', '==', clientId), limit(60));
    activeUnsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<FinancialRecord, 'id'>) }) as FinancialRecord,
        );
        onData(sortRecords(items));
      },
      (err) => {
        if (isQuotaExceededError(err)) {
          markQuotaExceeded(err instanceof Error ? err.message : String(err));
          onError?.(err);
          return;
        }
        if (shouldSuppressPermissionError(err, Boolean(auth.currentUser))) {
          return;
        }
        if (
          !disposed &&
          shouldRetryPermissionError({
            err,
            hasActiveAuthUser: Boolean(auth.currentUser),
            alreadyRetried: retriedAfterSync,
          })
        ) {
          retriedAfterSync = true;
          activeUnsub?.();
          activeUnsub = null;
          void recoverClientPortalSessionOnce().finally(() => {
            if (!disposed) attach();
          });
          return;
        }
        console.warn(
          `[Portal] Falha na assinatura de financialRecords para clientId=${clientId}:`,
          err instanceof Error ? err.message : String(err),
        );
        onError?.(err);
      },
    );
  };

  attach();

  return () => {
    disposed = true;
    activeUnsub?.();
    activeUnsub = null;
  };
}

/**
 * Escuta em tempo real pareceres técnicos liberados ao cliente (`viabilityAssessments`).
 */
export function subscribeClientViabilityAssessmentsLive(
  clientId: string,
  onData: (assessments: ViabilityAssessment[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  if (!clientId) {
    onData([]);
    return () => undefined;
  }

  const sortAssessments = (items: ViabilityAssessment[]): ViabilityAssessment[] =>
    [...items].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  if (import.meta.env.DEV && isDevE2eActive()) {
    const emit = () => {
      const list = ((getDevE2eDataset().viabilityAssessments || []) as ViabilityAssessment[]).filter(
        (v) => v.clientId === clientId && v.liberadoAoCliente === true,
      );
      onData(sortAssessments(list));
    };
    emit();
    return subscribeDevE2eChanges(emit);
  }

  if (!auth.currentUser || isQuotaCooldownActive()) {
    return () => undefined;
  }

  let disposed = false;
  let retriedAfterSync = false;
  let activeUnsub: (() => void) | null = null;

  const attach = () => {
    if (disposed || !auth.currentUser || isQuotaCooldownActive()) return;
    const q = query(
      collection(db, 'viabilityAssessments'),
      where('clientId', '==', clientId),
      where('liberadoAoCliente', '==', true),
      limit(20),
    );
    activeUnsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<ViabilityAssessment, 'id'>) }) as ViabilityAssessment,
        );
        onData(sortAssessments(items));
      },
      (err) => {
        if (isQuotaExceededError(err)) {
          markQuotaExceeded(err instanceof Error ? err.message : String(err));
          onError?.(err);
          return;
        }
        if (shouldSuppressPermissionError(err, Boolean(auth.currentUser))) {
          return;
        }
        if (
          !disposed &&
          shouldRetryPermissionError({
            err,
            hasActiveAuthUser: Boolean(auth.currentUser),
            alreadyRetried: retriedAfterSync,
          })
        ) {
          retriedAfterSync = true;
          activeUnsub?.();
          activeUnsub = null;
          void recoverClientPortalSessionOnce().finally(() => {
            if (!disposed) attach();
          });
          return;
        }
        console.warn(
          `[Portal] Falha na assinatura de viabilityAssessments para clientId=${clientId}:`,
          err instanceof Error ? err.message : String(err),
        );
        onError?.(err);
      },
    );
  };

  attach();

  return () => {
    disposed = true;
    activeUnsub?.();
    activeUnsub = null;
  };
}

/**
 * Escuta em tempo real os documentos (`caseDocuments`) de um processo específico (`caseId`)
 * no Painel da Equipe/Consultor, garantindo que qualquer foto ou documento enviado pelo
 * cliente apareça imediatamente sem depender do cache local de 45 minutos.
 */
export function subscribeCaseDocumentsForCase(
  caseId: string,
  onData: (docs: CaseDocument[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  if (!caseId) {
    onData([]);
    return () => undefined;
  }

  const sortDocs = (items: CaseDocument[]): CaseDocument[] =>
    [...items].sort((a, b) => (a.ordemEmissao || 0) - (b.ordemEmissao || 0));

  if (import.meta.env.DEV && isDevE2eActive()) {
    const emit = () => {
      const list = ((getDevE2eDataset().caseDocuments || []) as CaseDocument[]).filter(
        (d) => d.caseId === caseId,
      );
      onData(sortDocs(list));
    };
    emit();
    return subscribeDevE2eChanges(emit);
  }

  if (!auth.currentUser || isQuotaCooldownActive()) {
    return () => undefined;
  }

  const q = query(collection(db, 'caseDocuments'), where('caseId', '==', caseId), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const items = sortDocs(
        snap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<CaseDocument, 'id'>) }) as CaseDocument,
        ),
      );
      for (const [cachedRole, entry] of staffWorkspaceMemoryCache.entries()) {
        const others = (entry.data.caseDocuments || []).filter((d) => d.caseId !== caseId);
        staffWorkspaceMemoryCache.set(cachedRole, {
          fetchedAtMs: entry.fetchedAtMs,
          data: {
            ...entry.data,
            caseDocuments: [...others, ...items],
          },
        });
      }
      onData(items);
    },
    (err) => {
      if (isQuotaExceededError(err)) {
        markQuotaExceeded(err instanceof Error ? err.message : String(err));
        onError?.(err);
        return;
      }
      if (shouldSuppressPermissionError(err, Boolean(auth.currentUser))) {
        return;
      }
      console.warn(
        `[Painel] Falha na assinatura em tempo real de caseDocuments para caseId=${caseId}:`,
        err instanceof Error ? err.message : String(err),
      );
      onError?.(err);
    },
  );
}

export async function fetchVisaCatalogPublic(): Promise<{
  categories: VisaCategory[];
  requirements: VisaRequirement[];
  legalSources: LegalSource[];
}> {
  try {
    const [catSnap, reqSnap, legSnap] = await Promise.all([
      safeGetDocs(query(collection(db, 'visaCategories'), where('ativo', '==', true), limit(100))),
      safeGetDocs(query(collection(db, 'visaRequirements'), where('peso', '>=', 1), limit(300))),
      safeGetDocs(
        query(
          collection(db, 'legalSources'),
          where('statusVigencia', 'in', ['Vigente', 'Alterada', 'Revogada', 'A verificar']),
          limit(150),
        ),
      ),
    ]);
    const rawCategories = catSnap.empty
      ? SEED_VISA_CATEGORIES
      : catSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VisaCategory, 'id'>) }));
    const rawRequirements = reqSnap.empty
      ? SEED_VISA_REQUIREMENTS
      : reqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VisaRequirement, 'id'>) }));
    const rawLegalSources = legSnap.empty
      ? SEED_LEGAL_SOURCES
      : legSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LegalSource, 'id'>) }));

    // Mesclar novos itens oficiais do seed (PDI, SII, Art. 40, requisitos) sem sobrescrever customizações da equipe
    const merged = mergeWithOfficialSeedCatalog(
      rawLegalSources,
      rawCategories,
      rawRequirements,
      SEED_LEGAL_SOURCES,
      SEED_VISA_CATEGORIES,
      SEED_VISA_REQUIREMENTS,
    );

    // Auto-reparar código 15 (Reciprocidade Internacional/Mercosul) sempre como Verificado
    const mercosulSeed = SEED_VISA_CATEGORIES.find((v) => v.codigo === '15')!;
    const repairedCategories = merged.categories.map((c) => (c.codigo === '15' ? { ...c, ...mercosulSeed, id: c.id } : c));
    return { categories: repairedCategories, requirements: merged.requirements, legalSources: merged.legalSources };
  } catch {
    return {
      categories: SEED_VISA_CATEGORIES,
      requirements: SEED_VISA_REQUIREMENTS,
      legalSources: SEED_LEGAL_SOURCES,
    };
  }
}

export async function fetchActiveDiagnosticRules(): Promise<DiagnosticRuleVersion> {
  try {
    const q = query(collection(db, 'diagnosticRuleVersions'), where('ativa', '==', true), limit(10));
    const snap = await safeGetDocs(q);
    if (snap.empty) return DEFAULT_DIAGNOSTIC_RULE_VERSION;
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DiagnosticRuleVersion, 'id'>) }));
    rows.sort((a, b) => (b.dataPublicacao || '').localeCompare(a.dataPublicacao || ''));
    return rows[0] || DEFAULT_DIAGNOSTIC_RULE_VERSION;
  } catch {
    return DEFAULT_DIAGNOSTIC_RULE_VERSION;
  }
}

export async function fetchAllDiagnosticRuleVersions(): Promise<DiagnosticRuleVersion[]> {
  try {
    const snap = await safeGetDocs(query(collection(db, 'diagnosticRuleVersions'), limit(30)));
    if (snap.empty) return [DEFAULT_DIAGNOSTIC_RULE_VERSION];
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DiagnosticRuleVersion, 'id'>) }));
    return rows.sort((a, b) => (b.createdAt || b.dataPublicacao || '').localeCompare(a.createdAt || a.dataPublicacao || ''));
  } catch {
    return [DEFAULT_DIAGNOSTIC_RULE_VERSION];
  }
}

export async function publishDiagnosticRuleVersion(
  nextVersion: DiagnosticRuleVersion,
  previousActiveVersion: DiagnosticRuleVersion | null,
  role: UserRole,
): Promise<void> {
  if (!isEffectiveAdmin(role)) throw new Error('Somente administradores podem publicar versões de regras.');
  const now = new Date().toISOString();
  const payload: DiagnosticRuleVersion = sanitizeFirestoreData({
    ...nextVersion,
    ativa: true,
    createdAt: nextVersion.createdAt || now,
  });
  await executeValidatedAdminWrite(`diagnosticRuleVersions/${nextVersion.id}`, OperationType.WRITE, async () => {
    const existingVersions = await fetchAllDiagnosticRuleVersions().catch(() => []);
    await Promise.all(
      existingVersions
        .filter((v) => v.ativa && v.id !== nextVersion.id)
        .map((v) =>
          setDoc(doc(db, 'diagnosticRuleVersions', v.id), sanitizeFirestoreData({ ...v, ativa: false }), { merge: true }),
        ),
    );
    await setDoc(doc(db, 'diagnosticRuleVersions', nextVersion.id), payload);
  });
  await registrarAuditoria(
    'Publicar Versão Regras',
    'diagnosticRuleVersions',
    nextVersion.id,
    'versao_regras',
    previousActiveVersion ? { versao: previousActiveVersion.versao, regrasCount: previousActiveVersion.regras.length } : null,
    { versao: payload.versao, resumoMudanca: payload.resumoMudanca, publicadoPor: payload.publicadoPor },
    'admin',
  );
}

// =============================================================================
// Idempotent Admin Seed & Auto-repair Cód. 15 (Sentinel-Gated — Zero Repeat Scans)
// =============================================================================
export async function runIdempotentSeedsIfAdmin(
  role: UserRole,
  options?: { force?: boolean },
): Promise<boolean> {
  if (!isEffectiveAdmin(role)) return false;
  if (isQuotaCooldownActive()) return false;
  if (!options?.force && hasCompletedSeedVersion(SEED_SCHEMA_VERSION)) {
    return false;
  }

  let wroteAny = false;
  try {
    const cfgRef = doc(db, 'config', 'empresa');
    const cfgSnap = await safeGetDoc(cfgRef);
    const configAlreadyExisted = cfgSnap.exists();
    const existingData = configAlreadyExisted ? (cfgSnap.data() as Partial<EmpresaConfig>) : null;
    const existingPartnersSeededAt = existingData?.partnersSeededAt;

    // Fast path: if config/empresa already exists, has partnersSeededAt, and needs no legacy repairs,
    // verify Cód. 15 with 1 doc read and avoid scanning 9 collections on every fresh browser.
    const cfgPatch: Record<string, unknown> = {};
    if (configAlreadyExisted && existingData) {
      if (!existingData.partnersSeededAt) {
        cfgPatch.partnersSeededAt = new Date().toISOString();
      }
      if (!existingData.razao_social_cnpj_rut || LEGACY_RAZAO_SOCIAIS.has(existingData.razao_social_cnpj_rut)) {
        cfgPatch.razao_social_cnpj_rut = DEFAULT_EMPRESA_CONFIG.razao_social_cnpj_rut;
      }
      if (!existingData.responsavel_tecnico || LEGACY_RESPONSAVEIS_TECNICOS.has(existingData.responsavel_tecnico)) {
        cfgPatch.responsavel_tecnico = DEFAULT_EMPRESA_CONFIG.responsavel_tecnico;
      }
      if (!existingData.diretorTecnicoNome || LEGACY_DIRETOR_NOMES.has(existingData.diretorTecnicoNome.trim())) {
        cfgPatch.diretorTecnicoNome = DEFAULT_EMPRESA_CONFIG.diretorTecnicoNome;
      }
      if (!existingData.diretorTecnicoCargo || LEGACY_DIRETOR_CARGOS.has(existingData.diretorTecnicoCargo.trim())) {
        cfgPatch.diretorTecnicoCargo = DEFAULT_EMPRESA_CONFIG.diretorTecnicoCargo;
      }
      if (!existingData.diretorTecnicoDocumento || !existingData.diretorTecnicoDocumento.trim()) {
        cfgPatch.diretorTecnicoDocumento = DEFAULT_EMPRESA_CONFIG.diretorTecnicoDocumento;
      }
      if (existingData.endereco_cidade && LEGACY_ENDERECO_CIDADES.has(existingData.endereco_cidade.trim())) {
        cfgPatch.endereco_cidade = CURRENT_ENDERECO_CIDADE;
      }
      if (isLegacyDefaultContractText(existingData.textoContratoPadrao)) {
        cfgPatch.textoContratoPadrao = DEFAULT_CONTRATO_TEMPLATE;
        cfgPatch.textoContratoVersao = '3.0';
      }
      if (typeof existingData.termoLgpd === 'string') {
        const matchedLgpd = LEGACY_TERMO_LGPD_LINES.find((line) => existingData.termoLgpd!.includes(line));
        if (matchedLgpd) {
          cfgPatch.termoLgpd = existingData.termoLgpd.replace(matchedLgpd, CURRENT_TERMO_LGPD_LINE);
          cfgPatch.termoLgpdVersao = '3.0';
        }
      }
      if (isLegacyOrBrokenBrandUrl(existingData.logoUrl)) {
        cfgPatch.logoUrl = BRAND_ASSETS.logoLightPng;
        cfgPatch.layoutConfig = {
          ...(DEFAULT_EMPRESA_CONFIG.layoutConfig || {}),
          ...(existingData.layoutConfig || {}),
          logoAlturaPx: Math.max(44, Number(existingData.layoutConfig?.logoAlturaPx || 46)),
          mostrarNomeComLogo: false,
        };
      }
      if (isLegacyOrBrokenBrandUrl(existingData.logoDarkUrl)) {
        cfgPatch.logoDarkUrl = BRAND_ASSETS.logoDarkPng;
      }
      if (isLegacyOrBrokenBrandUrl(existingData.faviconUrl)) {
        cfgPatch.faviconUrl = BRAND_ASSETS.emblemLightSvg;
      }
      if (
        Array.isArray(existingData.siteDraft) &&
        existingData.siteDraft.some((s) => s?.imagemUrl && Boolean(LEGACY_IMAGE_REPLACEMENTS[s.imagemUrl]))
      ) {
        cfgPatch.siteDraft = normalizeSiteContentAssets(existingData.siteDraft);
      }
    }

    const mercosul = SEED_VISA_CATEGORIES.find((v) => v.codigo === '15')!;
    if (
      !options?.force &&
      configAlreadyExisted &&
      Boolean(existingPartnersSeededAt) &&
      Object.keys(cfgPatch).length === 0
    ) {
      const mercosulSnap = await safeGetDoc(doc(db, 'visaCategories', mercosul.id)).catch(() => null);
      if (mercosulSnap?.exists()) {
        markCompletedSeedVersion(SEED_SCHEMA_VERSION);
        return false;
      }
    }

    if (!configAlreadyExisted) {
      await setDoc(
        cfgRef,
        validateEmpresaConfigPayload({
          ...DEFAULT_EMPRESA_CONFIG,
          partnersSeededAt: new Date().toISOString(),
        }),
      );
      wroteAny = true;
    } else if (existingData && Object.keys(cfgPatch).length > 0) {
      const mergedValidated = validateEmpresaConfigPayload({
        ...existingData,
        ...cfgPatch,
      } as Partial<EmpresaConfig>);
      await setDoc(cfgRef, mergedValidated);
      wroteAny = true;
    }

    const siteSnap = await safeGetDocs(query(collection(db, 'siteContent'), limit(80)));
    if (siteSnap.empty) {
      await Promise.all(
        SEED_SITE_CONTENT.map((s) => setDoc(doc(db, 'siteContent', s.id), { ...s, updatedAt: new Date().toISOString() })),
      );
      wroteAny = true;
    } else {
      const docsToUpgrade = siteSnap.docs.filter((d) => {
        const data = d.data() as Partial<SiteContent>;
        const hasLegacyImg = Boolean(data.imagemUrl && LEGACY_IMAGE_REPLACEMENTS[data.imagemUrl]);
        const meta = (data.metadados || {}) as Record<string, unknown>;
        const formacaoAtual = String(meta.formacao || '').trim();
        const experienciaAtual = String(meta.experiencia || '').trim();
        const hasLegacyFormacao =
          data.secao === 'quem_somos' && (!formacaoAtual || LEGACY_FORMACAO_VALUES.has(formacaoAtual));
        const hasLegacyExperiencia =
          data.secao === 'quem_somos' && (!experienciaAtual || LEGACY_EXPERIENCIA_VALUES.has(experienciaAtual));
        return hasLegacyImg || hasLegacyFormacao || hasLegacyExperiencia;
      });
      if (docsToUpgrade.length > 0) {
        await Promise.all(
          docsToUpgrade.map((d) => {
            const data = d.data() as Partial<SiteContent>;
            const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
            const replacementImg = data.imagemUrl ? LEGACY_IMAGE_REPLACEMENTS[data.imagemUrl] : undefined;
            if (replacementImg) {
              patch.imagemUrl = replacementImg;
            }
            const meta = { ...((data.metadados || {}) as Record<string, unknown>) };
            let metaChanged = false;
            const formacaoAtual = String(meta.formacao || '').trim();
            if (data.secao === 'quem_somos' && (!formacaoAtual || LEGACY_FORMACAO_VALUES.has(formacaoAtual))) {
              meta.formacaoTitulo = meta.formacaoTitulo || CURRENT_FORMACAO_TITULO;
              meta.formacao = CURRENT_FORMACAO_TEXT;
              metaChanged = true;
            }
            const experienciaAtual = String(meta.experiencia || '').trim();
            if (data.secao === 'quem_somos' && (!experienciaAtual || LEGACY_EXPERIENCIA_VALUES.has(experienciaAtual))) {
              meta.experienciaTitulo = meta.experienciaTitulo || CURRENT_EXPERIENCIA_TITULO;
              meta.experiencia = CURRENT_EXPERIENCIA_TEXT;
              metaChanged = true;
            }
            if (metaChanged) {
              patch.metadados = meta;
            }
            return updateDoc(doc(db, 'siteContent', d.id), patch);
          }),
        );
        wroteAny = true;
      }
    }

    // Auto-reparar Cód. 15 somente se ausente ou desatualizado (evita escrita incondicional em todo login)
    const mercosulRef = doc(db, 'visaCategories', mercosul.id);
    const mercosulCheck = await safeGetDoc(mercosulRef);
    const existingMercosul = mercosulCheck.exists() ? (mercosulCheck.data() as Partial<VisaCategory>) : null;
    if (
      !existingMercosul ||
      existingMercosul.codigo !== mercosul.codigo ||
      existingMercosul.nomePortugues !== mercosul.nomePortugues ||
      existingMercosul.ativo !== true
    ) {
      await setDoc(mercosulRef, { ...mercosul, updatedAt: new Date().toISOString() }, { merge: true });
      wroteAny = true;
    }

    const visaSnap = await safeGetDocs(query(collection(db, 'visaCategories'), limit(20)));
    if (visaSnap.size < 3) {
      await Promise.all(
        SEED_VISA_CATEGORIES.map((v) =>
          setDoc(doc(db, 'visaCategories', v.id), { ...v, updatedAt: new Date().toISOString() }, { merge: true }),
        ),
      );
      wroteAny = true;
    }

    const reqSnap = await safeGetDocs(query(collection(db, 'visaRequirements'), limit(5)));
    if (reqSnap.empty) {
      await Promise.all(SEED_VISA_REQUIREMENTS.map((r) => setDoc(doc(db, 'visaRequirements', r.id), r)));
      wroteAny = true;
    }

    const legSnap = await safeGetDocs(query(collection(db, 'legalSources'), limit(150)));
    if (legSnap.empty) {
      await Promise.all(
        SEED_LEGAL_SOURCES.map((l) => setDoc(doc(db, 'legalSources', l.id), { ...l, updatedAt: new Date().toISOString() })),
      );
      wroteAny = true;
    } else {
      const existingLegIds = new Set(legSnap.docs.map((d) => d.id));
      const missingSeeds = SEED_LEGAL_SOURCES.filter((s) => !existingLegIds.has(s.id));
      if (missingSeeds.length > 0) {
        await Promise.all(
          missingSeeds.map((l) => setDoc(doc(db, 'legalSources', l.id), { ...l, updatedAt: new Date().toISOString() })),
        );
        wroteAny = true;
      }
    }

    const msgSnap = await safeGetDocs(query(collection(db, 'messageTemplates'), limit(5)));
    if (msgSnap.empty) {
      await Promise.all(SEED_MESSAGE_TEMPLATES.map((m) => setDoc(doc(db, 'messageTemplates', m.id), m)));
      wroteAny = true;
    }

    const docTplSnap = await safeGetDocs(query(collection(db, 'documentTemplates'), limit(80)));
    if (docTplSnap.empty) {
      await Promise.all(SEED_DOCUMENT_TEMPLATES.map((dt) => setDoc(doc(db, 'documentTemplates', dt.id), dt)));
      wroteAny = true;
    } else {
      const tplsToUpgrade = docTplSnap.docs
        .map((d) => ({
          id: d.id,
          upgraded: getUpgradedDocumentTemplate({ id: d.id, ...(d.data() as Partial<DocumentTemplate>) }),
        }))
        .filter((item): item is { id: string; upgraded: DocumentTemplate } => Boolean(item.upgraded));
      if (tplsToUpgrade.length > 0) {
        await Promise.all(
          tplsToUpgrade.map((item) =>
            updateDoc(doc(db, 'documentTemplates', item.id), {
              titulo: item.upgraded.titulo,
              conteudoHtml: item.upgraded.conteudoHtml,
              requerAssinaturaDiretor: item.upgraded.requerAssinaturaDiretor ?? true,
              versaoModelo: item.upgraded.versaoModelo || '2.0',
            }),
          ),
        );
        wroteAny = true;
      }
    }

    const [partSnap, partPubSnap] = await Promise.all([
      safeGetDocs(query(collection(db, 'partners'), limit(150))),
      safeGetDocs(query(collection(db, 'partnersPublic'), limit(150))),
    ]);
    if (
      shouldSeedInitialPartners({
        configAlreadyExisted,
        partnersSeededAt: existingPartnersSeededAt,
        existingPartnersCount: partSnap.size,
        existingPartnersPublicCount: partPubSnap.size,
      })
    ) {
      const nowIso = new Date().toISOString();
      await Promise.all(
        SEED_PARTNERS.flatMap((p) => [
          setDoc(doc(db, 'partners', p.full.id), { ...p.full, createdAt: nowIso }),
          setDoc(doc(db, 'partnersPublic', p.pub.id), { ...p.pub, updatedAt: nowIso }),
        ]),
      );
      wroteAny = true;
    } else if (!partPubSnap.empty) {
      const authoritativePartners = partSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Partial<Partner>),
      }));
      const orphanOrHiddenIds = findOrphanOrHiddenPublicPartnerIds(
        authoritativePartners,
        partPubSnap.docs.map((d) => d.id),
      );
      if (orphanOrHiddenIds.length > 0) {
        await Promise.allSettled(
          orphanOrHiddenIds.map(async (pubId) => {
            await deleteDoc(doc(db, 'partnersPublic', pubId));
            removePartnerFromOfflineSnapshot(pubId);
          }),
        );
        wroteAny = true;
      }
    }

    const rulesSnap = await safeGetDocs(query(collection(db, 'diagnosticRuleVersions'), limit(5)));
    if (rulesSnap.empty) {
      await setDoc(doc(db, 'diagnosticRuleVersions', DEFAULT_DIAGNOSTIC_RULE_VERSION.id), {
        ...DEFAULT_DIAGNOSTIC_RULE_VERSION,
        createdAt: new Date().toISOString(),
      });
      wroteAny = true;
    }

    markCompletedSeedVersion(SEED_SCHEMA_VERSION);
    return wroteAny;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err instanceof Error ? err.message : String(err));
    }
    console.warn('Aviso ao executar seed idempotente:', err);
    return wroteAny;
  }
}

// =============================================================================
// Public Submissions
// =============================================================================
export async function submitPartnerProposalPublic(
  payload: Omit<PartnerProposal, 'id' | 'status' | 'createdAt'> & { honeypot?: string },
): Promise<string> {
  const id = makeId('prop');
  const nowIso = new Date().toISOString();
  const record = sanitizeFirestoreData({
    ...payload,
    id,
    status: 'Pendente' as PartnerProposalStatus,
    statusUpdatedAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  if (import.meta.env.DEV && isDevE2eActive()) {
    devE2eSaveDocument('partnerProposals', id, record as Record<string, unknown>, true);
    return id;
  }
  try {
    await setDoc(doc(db, 'partnerProposals', id), record);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `partnerProposals/${id}`);
  }
}

export function generateSecureSessionToken(): string {
  const bytes = new Uint8Array(18);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return 'sess_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function saveDiagnosticSession(
  token: string,
  payload: Omit<DiagnosticSession, 'id' | 'updatedAt' | 'createdAt'> & { createdAt?: string },
  isNew: boolean,
): Promise<DiagnosticSession> {
  const now = new Date().toISOString();
  const session: DiagnosticSession = stripUndefined({
    id: token,
    etapaAtual: payload.etapaAtual,
    answers: payload.answers,
    concluido: payload.concluido,
    leadId: payload.leadId || '',
    expiraEmMs: payload.expiraEmMs,
    utm: payload.utm,
    createdAt: payload.createdAt || now,
    updatedAt: now,
  });
  const writePayload: Record<string, unknown> = { ...session };
  if (!isNew && !payload.createdAt) {
    delete writePayload.createdAt;
  }
  await setDoc(doc(db, 'diagnosticSessions', token), writePayload, { merge: !isNew });
  return session;
}

export async function fetchDiagnosticSessionByToken(token: string): Promise<DiagnosticSession | null> {
  if (!token || token.length < 20) return null;
  try {
    const snap = await getDoc(doc(db, 'diagnosticSessions', token));
    if (!snap.exists()) return null;
    const data = snap.data() as DiagnosticSession;
    if (data.expiraEmMs && data.expiraEmMs <= Date.now()) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export async function submitDiagnosticLeadPublic(
  payload: Omit<Lead, 'id' | 'createdAt' | 'statusFunil'>,
  options?: { existingLeadId?: string; createdAt?: string },
): Promise<{ leadId: string; createdAt?: string }> {
  const existingId =
    options?.existingLeadId && options.existingLeadId !== 'local-preview' ? options.existingLeadId : '';
  const initialId = existingId || makeId('lead');
  const isNew = !existingId;

  const sanitized = sanitizeDiagnosticLeadPayload(
    {
      ...payload,
      id: initialId,
      createdAt: options?.createdAt,
    },
    { isNew, forcePublicCreate: true },
  );

  if (import.meta.env.DEV && isDevE2eActive()) {
    devE2eSaveDocument('leads', initialId, sanitized as unknown as Record<string, unknown>, isNew);
    syncWorkspaceUpsert('leads', initialId, sanitized as unknown as Record<string, unknown>, !isNew);
    return { leadId: initialId, createdAt: sanitized.createdAt };
  }

  const writeDoc: Record<string, unknown> = { ...sanitized };
  if (existingId) {
    // Nunca sobrescreve notas nem createdAt original ao atualizar publicamente (exigido pelas regras Firestore)
    delete writeDoc.notas;
    delete writeDoc.createdAt;
  }

  try {
    await setDoc(doc(db, 'leads', initialId), writeDoc, { merge: Boolean(existingId) });
    syncWorkspaceUpsert('leads', initialId, sanitized as unknown as Record<string, unknown>, Boolean(existingId));
    return { leadId: initialId, createdAt: sanitized.createdAt };
  } catch (err) {
    // Se a atualização de um lead antigo falhar (ex.: lead excluído, convertido ou token divergente),
    // cria automaticamente um novo lead para que nenhum diagnóstico concluído se perca.
    if (existingId && shouldRetryDiagnosticLeadAsFreshCreate(err)) {
      const freshId = makeId('lead');
      const freshSanitized = sanitizeDiagnosticLeadPayload(
        {
          ...payload,
          id: freshId,
          createdAt: undefined,
        },
        { isNew: true, forcePublicCreate: true },
      );
      try {
        await setDoc(doc(db, 'leads', freshId), { ...freshSanitized });
        syncWorkspaceUpsert('leads', freshId, freshSanitized as unknown as Record<string, unknown>, false);
        return { leadId: freshId, createdAt: freshSanitized.createdAt };
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.CREATE, `leads/${freshId}`);
      }
    }
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `leads/${initialId}`);
  }
}

export async function recalculateLeadsWithRules(
  targetLeads: Lead[],
  ruleVersion: DiagnosticRuleVersion,
  categories: VisaCategory[],
  requirements: VisaRequirement[],
  legalSources: LegalSource[],
  empresa: EmpresaConfig,
  role: UserRole,
): Promise<number> {
  let updatedCount = 0;
  const now = new Date().toISOString();
  for (const lead of targetLeads) {
    if (!lead.respostasTriagem) continue;
    const diag = runDiagnosticEngine(lead.respostasTriagem, categories, requirements, legalSources, {
      ruleVersion,
      custosPadrao: empresa.custosPadrao,
      honorariosMinBrl: ruleVersion.honorariosMinBrl ?? empresa.honorariosPadraoMinBrl,
      honorariosMaxBrl: ruleVersion.honorariosMaxBrl ?? empresa.honorariosPadraoMaxBrl,
      taxaCambioBrlClp: ruleVersion.taxaCambioBrlClp ?? empresa.taxaCambioBrlClp,
      taxaCambioUsdBrl: ruleVersion.taxaCambioUsdBrl ?? empresa.taxaCambioUsdBrl,
    });
    if (!diag.recomendada) continue;
    const prevEntry: LeadRuleHistoryEntry = {
      versaoRegras: lead.versaoRegras || 'anterior',
      dataCalculo: lead.updatedAt || lead.createdAt,
      subcategoriaSugerida: lead.subcategoriaSugerida || lead.interesse || '—',
      notaViabilidade: lead.notaViabilidade ?? 0,
      confianca: lead.confianca || 'Média',
    };
    const nextHist = [...(lead.historicoResultados || []), prevEntry];
    const { prioridade, temperatura } = computeLeadPriorityAndTemperature(lead.respostasTriagem, diag);
    await saveDocumentAudited(
      'leads',
      lead.id,
      {
        ...lead,
        subcategoriaSugerida: `${diag.recomendada.visa.codigo} - ${diag.recomendada.visa.nomePortugues}`,
        interesse: diag.recomendada.visa.nomePortugues,
        notaViabilidade: diag.viabilidade.total,
        confianca: diag.confianca,
        temperatura,
        prioridade,
        flagsRisco: diag.flagsRisco.map((f) => f.pergunta),
        versaoRegras: ruleVersion.versao,
        historicoResultados: nextHist,
        updatedAt: now,
      },
      false,
      role,
      'recalculo_regras_diagnostico',
      { subcategoria: lead.subcategoriaSugerida, nota: lead.notaViabilidade, versao: lead.versaoRegras },
    );
    updatedCount += 1;
  }
  return updatedCount;
}

export async function syncDiagnosticFollowUpTasks(
  leads: Lead[],
  existingTasks: Task[],
  role: UserRole,
): Promise<number> {
  if (role !== 'admin' && role !== 'consultor' && role !== 'assistente') return 0;
  let created = 0;
  const existingTitles = new Set(existingTasks.map((t) => t.titulo));
  const nowMs = Date.now();

  for (const lead of leads) {
    if (lead.statusFunil === 'Fechado' || lead.statusFunil === 'Perdido') continue;

    // Lead que abandonou após informar contato -> Task "Retomar contato"
    if (lead.statusConclusao === 'Abandonado') {
      const title = `Retomar contato (abandono Etapa ${lead.etapaAtual || 1}): ${lead.nome}`;
      if (!existingTitles.has(title)) {
        const taskId = makeId('task');
        await saveDocumentAudited(
          'tasks',
          taskId,
          {
            id: taskId,
            titulo: title,
            descricao: `WhatsApp: ${lead.whatsapp} · E-mail: ${lead.email}. Lead interrompeu o diagnóstico antes da conclusão (sem envio automático externo).`,
            prazo: new Date(nowMs + 4 * 3600000).toISOString().slice(0, 10),
            prioridade: 'Alta',
            status: 'Pendente',
            createdAt: new Date().toISOString(),
          },
          true,
          role,
          'task_abandono_diagnostico',
        );
        existingTitles.add(title);
        created += 1;
      }
      continue;
    }

    // Leads concluídos em status 'Novo' -> Lembretes de follow-up 24h e 72h
    if (lead.statusFunil === 'Novo' && (!lead.statusConclusao || lead.statusConclusao === 'Concluído')) {
      const baseTs = Date.parse(lead.createdAt || '') || nowMs;
      const t24 = `Follow-up 24h diagnóstico: ${lead.nome}`;
      const t72 = `Follow-up 72h diagnóstico: ${lead.nome}`;
      if (!existingTitles.has(t24)) {
        const id24 = makeId('task');
        await saveDocumentAudited(
          'tasks',
          id24,
          {
            id: id24,
            titulo: t24,
            descricao: `Subcategoria: ${lead.subcategoriaSugerida || lead.interesse}. Contato: ${lead.whatsapp}.`,
            responsavelId: lead.responsavelId || '',
            prazo: new Date(baseTs + 24 * 3600000).toISOString().slice(0, 10),
            prioridade: lead.prioridade === 'Urgente' || lead.prioridade === 'Alta' ? 'Alta' : 'Média',
            status: 'Pendente',
            createdAt: new Date().toISOString(),
          },
          true,
          role,
          'task_followup_24h',
        );
        existingTitles.add(t24);
        created += 1;
      }
      if (!existingTitles.has(t72)) {
        const id72 = makeId('task');
        await saveDocumentAudited(
          'tasks',
          id72,
          {
            id: id72,
            titulo: t72,
            descricao: `Segundo acompanhamento do diagnóstico (${lead.subcategoriaSugerida || lead.interesse}). WhatsApp: ${lead.whatsapp}.`,
            responsavelId: lead.responsavelId || '',
            prazo: new Date(baseTs + 72 * 3600000).toISOString().slice(0, 10),
            prioridade: 'Média',
            status: 'Pendente',
            createdAt: new Date().toISOString(),
          },
          true,
          role,
          'task_followup_72h',
        );
        existingTitles.add(t72);
        created += 1;
      }
    }
  }
  return created;
}

export async function convertLeadToClientAndCaseEnhanced(params: {
  lead: Lead;
  clients: Client[];
  visaCategories: VisaCategory[];
  visaRequirements: VisaRequirement[];
  legalSources: LegalSource[];
  activeRules: DiagnosticRuleVersion;
  empresa: EmpresaConfig;
  role: UserRole;
  autorNome: string;
  modalidadeConsultoria?: PaidConsultancyModality;
}): Promise<{ clientId: string; caseId: string; clientReused: boolean; docsCount: number; tasksCount: number }> {
  const {
    lead,
    clients,
    visaCategories,
    visaRequirements,
    legalSources,
    activeRules,
    empresa,
    role,
    autorNome,
    modalidadeConsultoria,
  } = params;
  const chosenModality: PaidConsultancyModality = modalidadeConsultoria || lead.modalidadeInteresse || 'completa';
  const answers: DiagnosticAnswers | undefined = lead.respostasTriagem;

  const {
    findMatchingClientForLead,
    buildClientPayloadFromLead,
    resolveVisaCategoryForLead,
    extractDependentsFromDiagnosticAnswers,
  } = await import('../utils/leadConversionHelpers');
  const { buildClientExtraDocumentsFromDiagnostic } = await import('../utils/documentLegalizationCatalog');

  const plannedExtraDocs = answers ? buildClientExtraDocumentsFromDiagnostic(answers) : [];
  const existingClient = findMatchingClientForLead(lead, clients);

  let clientId = existingClient?.id;
  if (!clientId) {
    clientId = makeId('cli');
    const newClient = buildClientPayloadFromLead({
      clientId,
      lead,
      modality: chosenModality,
      extraDocuments: plannedExtraDocs,
    });
    await saveDocumentAudited('clients', clientId, newClient as unknown as Record<string, unknown>, true, role, 'conversao_lead');
  } else if (existingClient) {
    const needsUnarchive = Boolean(existingClient.arquivado);
    const needsModality = existingClient.modalidadeConsultoria !== chosenModality;
    const needsExtraDocs =
      plannedExtraDocs.length > 0 &&
      (!existingClient.documentosExtrasPlanejados || existingClient.documentosExtrasPlanejados.length === 0);
    if (needsUnarchive || needsModality || needsExtraDocs) {
      await saveDocumentAudited(
        'clients',
        existingClient.id,
        {
          ...existingClient,
          arquivado: false,
          modalidadeConsultoria: chosenModality,
          ...(needsExtraDocs ? { documentosExtrasPlanejados: plannedExtraDocs } : {}),
        },
        false,
        role,
        needsUnarchive ? 'reativacao_cliente_lead' : 'modalidadeConsultoria',
        existingClient.modalidadeConsultoria,
      );
    }
  }

  const matchedVisa = resolveVisaCategoryForLead(lead, visaCategories);

  const isResidentLead = answers?.localizacao === 'No Chile com residência';
  const residentSubcat = answers?.residenteSubcategoriaAtual || '';
  const residentMonths = answers?.mesesResidenciaChile ?? 0;
  const residentEligibleDefinitiva =
    isResidentLead &&
    !['03', '04', '05', '06', '10', '14'].includes(residentSubcat) &&
    (residentMonths >= 24 ||
      (residentMonths >= 12 &&
        (residentSubcat === '01' || residentSubcat === '12' || answers?.vinculoFormalizado === true)));

  const caseId = makeId('case');
  const newCase: Case = {
    id: caseId,
    titulo: `${lead.nome} – ${matchedVisa?.nomePortugues || lead.interesse || 'Residência no Chile'}`,
    clientId,
    tipoServico: residentEligibleDefinitiva
      ? 'Residência Definitiva'
      : isResidentLead
        ? 'Prorrogação'
        : 'Residência Temporal',
    visaCategoryId: matchedVisa?.id || 'visa_15_mercosul',
    subcategoriaIa: lead.subcategoriaSugerida || '',
    etapaPipeline: 2,
    statusSermig: 'Não protocolado',
    portalLiberado: Boolean(existingClient?.portalLiberado),
    modalidadeConsultoria: chosenModality,
    relatorioViabilidadeLiberado: false,
    ...(answers?.residenteDataVencimento
      ? { dataVencimentoResidencia: answers.residenteDataVencimento }
      : {}),
    prioridade: lead.prioridade || 'Alta',
    notaViabilidadeGeral: lead.notaViabilidade,
    createdAt: new Date().toISOString(),
  };
  await saveDocumentAudited('cases', caseId, newCase as unknown as Record<string, unknown>, true, role, 'conversao_lead');

  // Vincula imediatamente o lead ao cliente/caso criados para evitar estados órfãos mesmo se um anexo opcional falhar
  await saveDocumentAudited(
    'leads',
    lead.id,
    {
      ...lead,
      statusFunil: 'Fechado',
      primeiroContatoEm: lead.primeiroContatoEm || new Date().toISOString(),
      convertedClientId: clientId,
      convertedCaseId: caseId,
    },
    false,
    role,
    'conversao_em_caso',
  );

  // Gerar diagnóstico completo para vincular checklist por pessoa, plano de ação em tarefas e parecer inicial
  let docsCount = 0;
  let tasksCount = 0;

  if (answers) {
    const diag = runDiagnosticEngine(answers, visaCategories, visaRequirements, legalSources, {
      ruleVersion: activeRules,
      custosPadrao: empresa.custosPadrao,
      honorariosMinBrl: activeRules.honorariosMinBrl ?? empresa.honorariosPadraoMinBrl,
      honorariosMaxBrl: activeRules.honorariosMaxBrl ?? empresa.honorariosPadraoMaxBrl,
    });

    // Dependentes e checklist por pessoa (com regras etárias SERMIG preservando datas de nascimento)
    const createdDeps: Dependent[] = [];
    const extractedDeps = extractDependentsFromDiagnosticAnswers(answers);
    if (extractedDeps.length > 0) {
      for (const dep of extractedDeps) {
        const depId = makeId('dep');
        const depRecord: Dependent = {
          id: depId,
          clientId,
          nomeCompleto: dep.nome,
          parentesco: dep.parentesco,
          dataNascimento: dep.dataNascimento || undefined,
          idade: dep.idade,
          estudante: dep.estudante,
          nacionalidade: dep.nacionalidade || 'Brasileira',
          viajaComAmbosOsPais: dep.viajaComAmbosOsPais,
          possuiGuardaUnica: dep.possuiGuardaUnica,
        };
        try {
          await saveDocumentAudited('dependents', depId, depRecord as unknown as Record<string, unknown>, true, role, 'dependente_lead');
          createdDeps.push(depRecord);
        } catch (depErr) {
          reportAppError(depErr, {
            source: 'convert-lead-dependent',
            operation: OperationType.CREATE,
            path: `dependents/${depId}`,
          });
        }
      }
    } else if (diag.diagnosticoPorPessoa.length > 0) {
      for (const p of diag.diagnosticoPorPessoa) {
        if (p.papel === 'Dependente') {
          const depId = makeId('dep');
          const depRecord: Dependent = {
            id: depId,
            clientId,
            nomeCompleto: p.nome,
            parentesco:
              p.parentesco.includes('Cônjuge')
                ? 'Cônjuge'
                : p.parentesco.includes('Companheir')
                  ? 'Companheiro(a)'
                  : p.parentesco.includes('Filho')
                    ? 'Filho(a)'
                    : p.parentesco.includes('Entead')
                      ? 'Enteado(a)'
                      : p.parentesco.includes('Pai') || p.parentesco.includes('Mãe')
                        ? 'Pai/Mãe'
                        : 'Outro',
            nacionalidade: 'Brasileira',
          };
          try {
            await saveDocumentAudited('dependents', depId, depRecord as unknown as Record<string, unknown>, true, role, 'dependente_lead');
            createdDeps.push(depRecord);
          } catch (depErr) {
            reportAppError(depErr, {
              source: 'convert-lead-dependent',
              operation: OperationType.CREATE,
              path: `dependents/${depId}`,
            });
          }
        }
      }
    }

    const reqs = visaRequirements.filter((r) => r.visaCategoryId === (matchedVisa?.id || 'visa_15_mercosul'));

    // Checklist do Titular
    for (const req of reqs) {
      const docId = makeId('doc');
      const caseDoc: CaseDocument = {
        id: docId,
        caseId,
        clientId,
        pessoa: 'Titular',
        visaRequirementId: req.id,
        nomeDocumento: req.nomeDocumento,
        categoriaDoc: req.categoriaDoc,
        etapaEsteira: '1 Aguardando Envio',
        ordemEmissao: req.ordemPrioridadeEmissao,
        status: 'Pendente',
        validadeDias: req.validadeDias,
        apostilado: false,
        traduzido: false,
        exigeApostila: req.exigeApostila,
        exigeTraducao: req.exigeTraducao,
        obrigatorio: req.obrigatorio,
        peso: req.peso,
        versao: 1,
      };
      try {
        await saveDocumentAudited('caseDocuments', docId, caseDoc as unknown as Record<string, unknown>, true, role, 'checklist_lead');
        docsCount += 1;
      } catch (docErr) {
        reportAppError(docErr, { source: 'convert-lead-doc', operation: OperationType.CREATE, path: `caseDocuments/${docId}` });
      }
    }

    // Checklist etário específico para cada dependente (Ley 21.325 / Decreto 177)
    const { buildMissingDependentCaseDocuments } = await import('../utils/dependentDocumentRules');
    for (const depRecord of createdDeps) {
      const depDocs = buildMissingDependentCaseDocuments({
        dependent: depRecord,
        activeCase: { id: caseId, clientId },
        existingDocs: [],
        makeIdFn: makeId,
        dispensaTraducaoMercosul: (matchedVisa?.id || 'visa_15_mercosul') === 'visa_15_mercosul',
      });
      for (const depDoc of depDocs) {
        try {
          await saveDocumentAudited('caseDocuments', depDoc.id, depDoc as unknown as Record<string, unknown>, true, role, 'checklist_dependente_lead');
          docsCount += 1;
        } catch (depDocErr) {
          reportAppError(depDocErr, { source: 'convert-lead-dep-doc', operation: OperationType.CREATE, path: `caseDocuments/${depDoc.id}` });
        }
      }
    }

    // Tarefas do plano de ação (Faça agora + Em 30 dias + Antes do protocolo)
    const allActions = [
      ...diag.planoAcao.facaAgora.slice(0, 3).map((a) => ({ ...a, grupo: 'Faça agora' })),
      ...diag.planoAcao.em30Dias.slice(0, 2).map((a) => ({ ...a, grupo: 'Em 30 dias' })),
      ...diag.planoAcao.antesProtocolo.slice(0, 2).map((a) => ({ ...a, grupo: 'Antes do protocolo' })),
    ];
    for (const act of allActions) {
      const taskId = makeId('task');
      const t: Task = {
        id: taskId,
        titulo: `[${act.grupo}] ${act.titulo}`,
        descricao: act.detalhe,
        caseId,
        clientId,
        prioridade: act.grupo === 'Faça agora' ? 'Alta' : 'Média',
        status: 'Pendente',
        createdAt: new Date().toISOString(),
      };
      try {
        await saveDocumentAudited('tasks', taskId, t as unknown as Record<string, unknown>, true, role, 'plano_acao_lead');
        tasksCount += 1;
      } catch (taskErr) {
        reportAppError(taskErr, { source: 'convert-lead-task', operation: OperationType.CREATE, path: `tasks/${taskId}` });
      }
    }

    // Parecer técnico inicial vinculado ao caso
    const assessmentId = makeId('viab');
    const assessment: ViabilityAssessment = {
      id: assessmentId,
      caseId,
      clientId,
      versao: 1,
      enquadramentoLegal: `Indicação inicial (${diag.versaoRegras.versao}): ${lead.subcategoriaSugerida || matchedVisa?.nomePortugues}. Confiança: ${diag.confianca}.`,
      elegibilidadeRiscos:
        diag.flagsRisco.length > 0
          ? diag.flagsRisco.map((f) => f.pergunta).join('; ')
          : diag.flagsRevisaoConsultor.length > 0
            ? diag.flagsRevisaoConsultor.map((f) => f.label).join('; ')
            : 'Sem flags de risco alto declaradas.',
      fundamentacaoNormativa: diag.fontesLegais.map((f) => `${f.titulo} (${f.numeroAno})`).join(' · '),
      recomendacoes: diag.caminho,
      notaGeral: diag.viabilidade.total,
      rascunhoIa: false,
      liberadoAoCliente: false,
      autorNome,
      createdAt: new Date().toISOString(),
    };
    if (role === 'admin' || role === 'consultor') {
      try {
        await saveDocumentAudited('viabilityAssessments', assessmentId, assessment as unknown as Record<string, unknown>, true, role, 'parecer_inicial_lead');
      } catch (viabErr) {
        reportAppError(viabErr, { source: 'convert-lead-viab', operation: OperationType.CREATE, path: `viabilityAssessments/${assessmentId}` });
      }
    }
  }

  return { clientId, caseId, clientReused: Boolean(existingClient), docsCount, tasksCount };
}

// =============================================================================
// Generic Audited CRUD Helpers
// =============================================================================
function isFirestorePermissionError(err: unknown): boolean {
  return isPermissionDeniedLike(err);
}

export async function saveDocumentAudited<T extends Record<string, unknown>>(
  collectionName: string,
  id: string,
  data: T,
  isNew: boolean,
  actorRole?: UserRole,
  campoLabel = 'registro',
  antes?: unknown,
): Promise<void> {
  const pathStr = `${collectionName}/${id}`;
  const normalized = normalizeCollectionWritePayload(collectionName, id, {
    ...data,
    id,
    updatedAt: new Date().toISOString(),
  });

  if (import.meta.env.DEV && isDevE2eActive()) {
    devE2eSaveDocument(collectionName, id, normalized, isNew);
    return;
  }

  // For `cases`, legacy documents may contain `valorContrato`, which `firestore.rules` forbids.
  // Explicitly pass `deleteField()` on merge updates so Firestore purges any legacy key.
  const writePayload: Record<string, unknown> =
    collectionName === 'cases' && !isNew
      ? { ...normalized, valorContrato: deleteField() }
      : normalized;

  const performWrite = async () => {
    const useMerge = !isNew && collectionName !== 'config';
    if (useMerge) {
      await setDoc(doc(db, collectionName, id), writePayload, { merge: true });
    } else {
      await setDoc(doc(db, collectionName, id), normalized);
    }
    patchCachedWorkspacesUpsert(collectionName, id, normalized, useMerge);
    invalidateClientPortalCache();
    await registrarAuditoria(
      isNew ? 'Criar' : 'Atualizar',
      collectionName,
      id,
      campoLabel,
      antes ?? null,
      normalized,
      actorRole,
    );
  };

  try {
    await performWrite();
  } catch (err) {
    const currentUser = auth.currentUser;
    if (isFirestorePermissionError(err) && currentUser) {
      try {
        await currentUser.getIdToken(true);
        if (isPrimaryAdminEmail(currentUser.email)) {
          clearAdminVerificationCache();
          await verifyAndEnsureAdminAccess(currentUser, { force: true });
        } else {
          await ensureSignedInClientPortalSynced();
        }
        await performWrite();
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, isNew ? OperationType.CREATE : OperationType.UPDATE, pathStr);
      }
    }
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, pathStr);
  }
}

/**
 * Atualização parcial estrita (`updateDoc`) para operações iniciadas pelo cliente no Portal do Cliente.
 *
 * Envia APENAS as chaves do `patch` (nunca faz spread do documento inteiro nem injeta `id`),
 * garantindo aderência total às cláusulas `affectedKeys().hasOnly(...)` em `firestore.rules`.
 * Em caso de permissão desatualizada, revalida automaticamente token + vínculo `users/{uid}.clientId`
 * e repete a gravação sem exigir nenhum clique manual em "Sincronizar permissões".
 */
export async function updateClientPortalDocAudited(
  collectionName: string,
  id: string,
  patch: Record<string, unknown>,
  campoLabel = 'registro',
  antes?: unknown,
): Promise<void> {
  const pathStr = `${collectionName}/${id}`;
  const cleanPatch = sanitizeFirestoreData(patch);
  if (Object.keys(cleanPatch).length === 0) return;

  if (import.meta.env.DEV && isDevE2eActive()) {
    devE2eSaveDocument(collectionName, id, cleanPatch, false);
    return;
  }

  const auditSummaryPatch = { ...cleanPatch };
  if (typeof auditSummaryPatch.assinaturaDataUrl === 'string' && auditSummaryPatch.assinaturaDataUrl.startsWith('data:image/')) {
    auditSummaryPatch.assinaturaDataUrl = `[assinatura_base64_${auditSummaryPatch.assinaturaDataUrl.length}_chars]`;
  }
  if (typeof auditSummaryPatch.arquivoUrl === 'string' && auditSummaryPatch.arquivoUrl.startsWith('data:')) {
    auditSummaryPatch.arquivoUrl = `[arquivo_inline_${auditSummaryPatch.arquivoUrl.length}_chars]`;
  }

  const performPatch = async () => {
    await updateDoc(doc(db, collectionName, id), cleanPatch);
    patchCachedWorkspacesUpsert(collectionName, id, cleanPatch, true);
    invalidateClientPortalCache();
    await registrarAuditoria(
      'Atualizar',
      collectionName,
      id,
      campoLabel,
      antes ?? null,
      auditSummaryPatch,
      'cliente',
    ).catch(() => undefined);
  };

  try {
    await performPatch();
  } catch (err) {
    const currentUser = auth.currentUser;
    if (isFirestorePermissionError(err) && currentUser) {
      try {
        await recoverClientPortalSessionOnce();
        if (isPrimaryAdminEmail(currentUser.email)) {
          clearAdminVerificationCache();
          await verifyAndEnsureAdminAccess(currentUser, { force: true }).catch(() => undefined);
        }
        await performPatch();
        return;
      } catch (retryErr) {
        if (isFirestorePermissionError(retryErr)) {
          if (collectionName === 'budgets' && typeof cleanPatch.status === 'string') {
            const latestSnap = await getDocFromServer(doc(db, collectionName, id)).catch(() => null);
            const latestStatus = latestSnap?.exists() ? (latestSnap.data() as { status?: unknown }).status : null;
            if (latestStatus === cleanPatch.status) {
              patchCachedWorkspacesUpsert(collectionName, id, cleanPatch, true);
              invalidateClientPortalCache();
              return;
            }
          } else if (collectionName === 'generatedDocuments') {
            const latestSnap = await getDocFromServer(doc(db, collectionName, id)).catch(() => null);
            const latestData = latestSnap?.exists()
              ? (latestSnap.data() as { status?: unknown; confirmadoLeituraEm?: unknown })
              : null;
            const alreadySigned = cleanPatch.status === 'Assinado' && latestData?.status === 'Assinado';
            const alreadyRead =
              !('status' in cleanPatch) &&
              typeof cleanPatch.confirmadoLeituraEm === 'string' &&
              typeof latestData?.confirmadoLeituraEm === 'string' &&
              latestData.confirmadoLeituraEm.length > 0;
            if (alreadySigned || alreadyRead) {
              patchCachedWorkspacesUpsert(collectionName, id, cleanPatch, true);
              invalidateClientPortalCache();
              return;
            }
          }
        }
        handleFirestoreError(retryErr, OperationType.UPDATE, pathStr);
      }
    }
    handleFirestoreError(err, OperationType.UPDATE, pathStr);
  }
}

/**
 * Atualiza exclusivamente os campos básicos permitidos do próprio usuário em `users/{uid}`,
 * permitindo que clientes recém-cadastrados (mesmo antes de terem registro em `clients`)
 * preencham seus dados cadastrais diretamente pelo Portal do Cliente.
 */
export async function updateUserBasicProfileSelf(
  uid: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const pathStr = `users/${uid}`;
  const cleanPatch = sanitizeFirestoreData(patch);
  if (!uid || Object.keys(cleanPatch).length === 0) return;

  if (import.meta.env.DEV && isDevE2eActive()) {
    devE2eSaveDocument('users', uid, cleanPatch, false);
    return;
  }

  const userRef = doc(db, 'users', uid);

  const performWrite = async (): Promise<void> => {
    const existingSnap = await getDoc(userRef);
    if (existingSnap.exists()) {
      await updateDoc(userRef, cleanPatch);
      patchCachedWorkspacesUpsert('users', uid, cleanPatch, true);
      return;
    }

    const currentUser = auth.currentUser;
    const normalizedEmail = (currentUser?.email || '').trim().toLowerCase();
    if (!currentUser || currentUser.uid !== uid || !normalizedEmail) {
      throw new Error('Sessão expirada. Entre novamente para salvar seus dados básicos.');
    }

    const nowIso = new Date().toISOString();
    const providerIds = (currentUser.providerData || []).map((p) => p?.providerId);
    const authProvider = providerIds.includes('google.com')
      ? 'google'
      : providerIds.includes('password')
        ? 'password'
        : 'other';

    const bootstrapDoc = sanitizeFirestoreData({
      uid,
      nome:
        (typeof cleanPatch.nome === 'string' && cleanPatch.nome.trim()) ||
        currentUser.displayName?.trim() ||
        normalizedEmail.split('@')[0] ||
        'Cliente',
      email: normalizedEmail,
      role: 'cliente',
      status: 'pendente',
      authProvider,
      lastLoginAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
      ...cleanPatch,
    });

    await setDoc(userRef, bootstrapDoc);
    patchCachedWorkspacesUpsert('users', uid, bootstrapDoc, true);
  };

  try {
    await performWrite();
  } catch (err) {
    const currentUser = auth.currentUser;
    if (isFirestorePermissionError(err) && currentUser && currentUser.uid === uid) {
      try {
        await currentUser.getIdToken(true);
        await performWrite();
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.UPDATE, pathStr);
      }
    }
    handleFirestoreError(err, OperationType.UPDATE, pathStr);
  }
}

export async function deleteDocumentAudited(
  collectionName: string,
  id: string,
  actorRole?: UserRole,
  antes?: unknown,
): Promise<void> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    devE2eDeleteDocument(collectionName, id);
    return;
  }
  const pathStr = `${collectionName}/${id}`;
  const performDelete = async () => {
    await deleteDoc(doc(db, collectionName, id));
    patchCachedWorkspacesDelete(collectionName, id);
    invalidateClientPortalCache();
    await registrarAuditoria('Excluir', collectionName, id, 'registro', antes ?? id, null, actorRole);
  };
  try {
    await performDelete();
  } catch (err) {
    const currentUser = auth.currentUser;
    if (isFirestorePermissionError(err) && currentUser) {
      try {
        await currentUser.getIdToken(true);
        if (isPrimaryAdminEmail(currentUser.email)) {
          clearAdminVerificationCache();
          await verifyAndEnsureAdminAccess(currentUser, { force: true });
        }
        await performDelete();
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.DELETE, pathStr);
      }
    }
    handleFirestoreError(err, OperationType.DELETE, pathStr);
  }
}

export async function logSensitiveDocumentAccess(
  docItem: Pick<CaseDocument, 'id' | 'caseId' | 'clientId' | 'nomeDocumento' | 'categoriaDoc' | 'pessoa'>,
  action: 'visualizar' | 'baixar',
  role: UserRole,
): Promise<void> {
  if (docItem.categoriaDoc !== 'Antecedentes' && docItem.categoriaDoc !== 'Identidade') return;
  try {
    await registrarAuditoria(
      action === 'baixar' ? 'Download Doc Sensível' : 'Visualização Doc Sensível',
      'caseDocuments',
      docItem.id,
      `acesso_${action}`,
      null,
      {
        caseId: docItem.caseId,
        clientId: docItem.clientId,
        pessoa: docItem.pessoa,
        nomeDocumento: docItem.nomeDocumento,
        categoriaDoc: docItem.categoriaDoc,
      },
      role,
    );
  } catch {
    // non-blocking
  }
}

export async function setClientPortalAccessAudited(params: {
  client: Client;
  portalLiberado: boolean;
  modalidadeConsultoria?: PaidConsultancyModality;
  role: UserRole;
  extraClientFields?: Partial<Client>;
  targetUserUid?: string;
}): Promise<{ userLinked: boolean; syncedCases: number; updatedClient: Client }> {
  const { client, portalLiberado, modalidadeConsultoria, role, extraClientFields, targetUserUid } = params;
  if (role !== 'admin' && role !== 'consultor') {
    throw new Error('Apenas Admin ou Consultor podem liberar ou alterar o acesso ao Portal do Cliente.');
  }

  const now = new Date().toISOString();
  const normalizedEmail = (client.email || '').trim().toLowerCase();
  const nextModality: PaidConsultancyModality =
    modalidadeConsultoria || client.modalidadeConsultoria || 'completa';

  // 1. Procura conta do cliente (Google ou cadastro com e-mail e senha) em users/{uid}
  const explicitTargetUid = (targetUserUid || '').trim();
  let matchedUserUid = explicitTargetUid || client.userId || '';
  let matchedUserData: UserProfile | null = null;
  let staleUserUid =
    explicitTargetUid && client.userId && client.userId !== explicitTargetUid ? client.userId : '';
  let staleUserIsClient = false;

  try {
    if (staleUserUid) {
      const oldSnap = await safeGetDoc(doc(db, 'users', staleUserUid));
      if (oldSnap.exists()) {
        staleUserIsClient = (oldSnap.data() as UserProfile).role === 'cliente';
      }
    }

    if (explicitTargetUid) {
      const targetSnap = await safeGetDoc(doc(db, 'users', explicitTargetUid));
      if (targetSnap.exists()) {
        const candidateData = targetSnap.data() as UserProfile;
        if (candidateData.role === 'cliente') {
          matchedUserUid = explicitTargetUid;
          matchedUserData = candidateData;
        } else {
          matchedUserUid = '';
        }
      } else {
        matchedUserUid = explicitTargetUid;
      }
    } else if (matchedUserUid) {
      const uSnap = await safeGetDoc(doc(db, 'users', matchedUserUid));
      if (uSnap.exists()) {
        const candidateData = uSnap.data() as UserProfile;
        const candidateEmail = (candidateData.email || '').trim().toLowerCase();
        if (!normalizedEmail || !candidateEmail || candidateEmail === normalizedEmail) {
          matchedUserData = candidateData;
        } else {
          // E-mail alterado no cadastro (ex.: migração para e-mail sem Gmail) — limpa vínculo antigo
          staleUserUid = matchedUserUid;
          staleUserIsClient = candidateData.role === 'cliente';
          matchedUserUid = '';
        }
      } else {
        staleUserUid = matchedUserUid;
        matchedUserUid = '';
      }
    }

    if (!matchedUserUid && normalizedEmail) {
      const uq = await safeGetDocs(query(collection(db, 'users'), where('email', '==', normalizedEmail), limit(10)));
      if (!uq.empty) {
        const candidate = uq.docs.find((d) => (d.data() as UserProfile).role === 'cliente') || uq.docs[0];
        matchedUserUid = candidate.id;
        matchedUserData = candidate.data() as UserProfile;
      } else {
        // Fallback case-insensitive limitado para e-mails legados sem estourar cota
        const allUsersSnap = await safeGetDocs(query(collection(db, 'users'), limit(100)));
        const foundDoc = allUsersSnap.docs.find((d) => {
          const data = d.data() as UserProfile;
          return data.role === 'cliente' && (data.email || '').trim().toLowerCase() === normalizedEmail;
        });
        if (foundDoc) {
          matchedUserUid = foundDoc.id;
          matchedUserData = foundDoc.data() as UserProfile;
        }
      }
    }
  } catch {
    // Non-blocking: se usuário ainda não criou conta (Google ou e-mail/senha), será sincronizado no 1º acesso verificado ou via vínculo manual
  }

  // 2. Atualiza clients/{clientId} com e-mail normalizado, modalidade e userId vinculado
  const nextUserId = matchedUserUid || (staleUserUid ? '' : client.userId || '');
  const updatedClient: Client = {
    ...client,
    ...extraClientFields,
    email: normalizedEmail || client.email,
    userId: nextUserId,
    portalLiberado,
    statusAcessoPortal: portalLiberado ? 'Liberado' : 'Pendente liberação',
    modalidadeConsultoria: nextModality,
    updatedAt: now,
  };

  await saveDocumentAudited(
    'clients',
    client.id,
    updatedClient as unknown as Record<string, unknown>,
    false,
    role,
    'portalLiberado',
    {
      portalLiberado: client.portalLiberado,
      statusAcessoPortal: client.statusAcessoPortal,
      modalidadeConsultoria: client.modalidadeConsultoria,
    },
  );

  // 2b. Se o e-mail do cliente mudou e havia conta antiga vinculada, revoga o vínculo obsoleto
  if (staleUserUid && staleUserIsClient && staleUserUid !== matchedUserUid) {
    try {
      await updateDoc(doc(db, 'users', staleUserUid), {
        clientId: '',
        status: 'pendente',
        updatedAt: now,
      });
    } catch {
      // Non-blocking
    }
  }

  // 3. Sincroniza users/{uid} se o cliente já fez login/cadastro (somente role === 'cliente')
  let userLinked = false;
  if (matchedUserUid && matchedUserData && matchedUserData.role === 'cliente') {
    try {
      await updateDoc(doc(db, 'users', matchedUserUid), {
        clientId: client.id,
        status: portalLiberado ? 'ativo' : 'pendente',
        updatedAt: now,
      });
      userLinked = true;
    } catch (err) {
      reportAppError(err, {
        source: 'portal-sync-user',
        operation: OperationType.UPDATE,
        path: `users/${matchedUserUid}`,
      });
    }
  }

  // 4. Sincroniza os casos vinculados ao cliente
  let syncedCases = 0;
  try {
    const casesSnap = await safeGetDocs(
      query(collection(db, 'cases'), where('clientId', '==', client.id), limit(50)),
    );
    for (const cDoc of casesSnap.docs) {
      const cData = cDoc.data() as Case;
      if (cData.portalLiberado !== portalLiberado || cData.modalidadeConsultoria !== nextModality) {
        await updateDoc(doc(db, 'cases', cDoc.id), {
          portalLiberado,
          modalidadeConsultoria: nextModality,
          updatedAt: now,
        });
        syncedCases += 1;
      }
    }
  } catch {
    // Non-blocking
  }

  return { userLinked, syncedCases, updatedClient };
}

export async function archiveClientAudited(client: Client, role: UserRole): Promise<void> {
  const now = new Date().toISOString();
  await saveDocumentAudited(
    'clients',
    client.id,
    {
      ...client,
      arquivado: true,
      arquivadoEm: now,
      portalLiberado: false,
      statusAcessoPortal: 'Não solicitado',
    },
    false,
    role,
    'arquivar_cliente',
    { arquivado: client.arquivado ?? false, portalLiberado: client.portalLiberado },
  );
  if (client.userId) {
    try {
      const uSnap = await getDoc(doc(db, 'users', client.userId));
      if (uSnap.exists() && (uSnap.data() as UserProfile).role === 'cliente') {
        await updateDoc(doc(db, 'users', client.userId), { status: 'pendente', updatedAt: now });
      }
    } catch {
      // ignore
    }
  }
}

export async function mergeClientsAudited(params: {
  primaryClient: Client;
  duplicateClient: Client;
  dependents: Dependent[];
  cases: Case[];
  caseFinancials: CaseFinancialSummary[];
  caseDocuments: CaseDocument[];
  tasks: Task[];
  deadlines: Deadline[];
  appointments: Appointment[];
  communicationLogs: CommunicationLog[];
  viabilityAssessments: ViabilityAssessment[];
  budgets: Budget[];
  financialRecords: FinancialRecord[];
  generatedDocuments: GeneratedDocument[];
  role: UserRole;
}): Promise<number> {
  const {
    primaryClient,
    duplicateClient,
    dependents,
    cases,
    caseFinancials,
    caseDocuments,
    tasks,
    deadlines,
    appointments,
    communicationLogs,
    viabilityAssessments,
    budgets,
    financialRecords,
    generatedDocuments,
    role,
  } = params;
  if (role !== 'admin' && role !== 'consultor') {
    throw new Error('Sem permissão para mesclar cadastros de clientes.');
  }
  const now = new Date().toISOString();
  const mergedPrimary: Client = {
    ...primaryClient,
    cpf: primaryClient.cpf || duplicateClient.cpf || '',
    whatsapp: primaryClient.whatsapp || duplicateClient.whatsapp || '',
    email: primaryClient.email || duplicateClient.email || '',
    nacionalidade: primaryClient.nacionalidade || duplicateClient.nacionalidade,
    profissao: primaryClient.profissao || duplicateClient.profissao,
    estadoCivil: primaryClient.estadoCivil || duplicateClient.estadoCivil,
    enderecoCompleto: primaryClient.enderecoCompleto || duplicateClient.enderecoCompleto,
    filiacao: primaryClient.filiacao || duplicateClient.filiacao,
    naturalidade: primaryClient.naturalidade || duplicateClient.naturalidade,
    idiomas: primaryClient.idiomas || duplicateClient.idiomas,
    contatoEmergencia: primaryClient.contatoEmergencia || duplicateClient.contatoEmergencia,
    passaporte: primaryClient.passaporte?.numero ? primaryClient.passaporte : duplicateClient.passaporte,
    observacoes: [primaryClient.observacoes, duplicateClient.observacoes].filter(Boolean).join('\n'),
    observacoesInternas: [primaryClient.observacoesInternas, duplicateClient.observacoesInternas].filter(Boolean).join('\n'),
    lgpdAceito: primaryClient.lgpdAceito || duplicateClient.lgpdAceito,
    lgpdAceitoEm: primaryClient.lgpdAceitoEm || duplicateClient.lgpdAceitoEm,
    lgpdVersao: primaryClient.lgpdVersao || duplicateClient.lgpdVersao,
  };
  await saveDocumentAudited(
    'clients',
    primaryClient.id,
    mergedPrimary as unknown as Record<string, unknown>,
    false,
    role,
    'mesclar_cliente_destino',
    { mergedFrom: duplicateClient.id },
  );

  let movedCount = 0;
  const moveCol = async <T extends { id: string; clientId?: string }>(col: string, items: T[]) => {
    for (const item of items.filter((i) => i.clientId === duplicateClient.id)) {
      await setDoc(doc(db, col, item.id), { clientId: primaryClient.id, updatedAt: now }, { merge: true });
      movedCount += 1;
    }
  };

  await Promise.all([
    moveCol('dependents', dependents),
    moveCol('cases', cases),
    moveCol('caseDocuments', caseDocuments),
    moveCol('tasks', tasks),
    moveCol('deadlines', deadlines),
    moveCol('appointments', appointments),
    moveCol('communicationLogs', communicationLogs),
    moveCol('viabilityAssessments', viabilityAssessments),
    moveCol('budgets', budgets),
    moveCol('financialRecords', financialRecords),
    moveCol('generatedDocuments', generatedDocuments),
    ...caseFinancials
      .filter((cf) => cf.clientId === duplicateClient.id)
      .map(async (cf) => {
        await setDoc(doc(db, 'caseFinancials', cf.caseId), { clientId: primaryClient.id, updatedAt: now }, { merge: true });
        movedCount += 1;
      }),
  ]);

  await saveDocumentAudited(
    'clients',
    duplicateClient.id,
    {
      ...duplicateClient,
      arquivado: true,
      arquivadoEm: now,
      mescladoEm: now,
      portalLiberado: false,
      statusAcessoPortal: 'Não solicitado',
      observacoesInternas: `${duplicateClient.observacoesInternas ? duplicateClient.observacoesInternas + '\n' : ''}Mesclado no cadastro ${primaryClient.id} (${primaryClient.nomeCompleto}) em ${now}.`,
    },
    false,
    role,
    'mesclar_cliente_origem',
    { mergedInto: primaryClient.id },
  );

  markWorkspaceCollectionsDirty([
    'clients',
    'dependents',
    'cases',
    'caseFinancials',
    'caseDocuments',
    'tasks',
    'deadlines',
    'appointments',
    'communicationLogs',
    'viabilityAssessments',
    'budgets',
    'financialRecords',
    'generatedDocuments',
  ]);
  await registrarAuditoria(
    'Mesclar Clientes',
    'clients',
    primaryClient.id,
    'mesclagem',
    { originClientId: duplicateClient.id, originNome: duplicateClient.nomeCompleto },
    { targetClientId: primaryClient.id, targetNome: primaryClient.nomeCompleto, movedCount },
    role,
  );
  return movedCount;
}

async function queryCollectionDocsSafe<T>(
  colName: string,
  field: string,
  value: string,
): Promise<Array<T & { id: string }>> {
  if (!value) return [];
  try {
    const snap = await getDocs(query(collection(db, colName), where(field, '==', value)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as unknown as T) }));
  } catch {
    return [];
  }
}

async function deleteDocSafeIgnoreMissing(colName: string, docId: string): Promise<boolean> {
  if (!docId) return false;
  try {
    await deleteDoc(doc(db, colName, docId));
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (msg.includes('not-found') || msg.includes('not_found')) {
      return false;
    }
    throw err;
  }
}

function mergeUniqueById<T extends { id?: string }>(...lists: Array<T[] | undefined>): Array<T & { id: string }> {
  const map = new Map<string, T & { id: string }>();
  for (const list of lists) {
    if (!list) continue;
    for (const item of list) {
      if (item && item.id) {
        map.set(item.id, item as T & { id: string });
      }
    }
  }
  return Array.from(map.values());
}

function purgeClientFromAllWorkspaceCaches(
  deletedClient: Pick<Client, 'id' | 'userId'>,
  deletedCaseIds: Set<string>,
  unlinkedLeadMap: Map<string, Lead>,
): void {
  const rolesToPatch: UserRole[] = ['admin', 'consultor', 'assistente'];
  for (const r of rolesToPatch) {
    const memEntry = staffWorkspaceMemoryCache.get(r);
    if (memEntry) {
      const purged = purgeClientFromWorkspaceSnapshot(
        memEntry.data as unknown as WorkspaceDataShape,
        deletedClient,
        deletedCaseIds,
        unlinkedLeadMap,
      ) as unknown as StaffWorkspaceData;
      staffWorkspaceMemoryCache.set(r, { fetchedAtMs: memEntry.fetchedAtMs, data: purged });
      saveStaffWorkspaceCache(r, purged);
      continue;
    }
    const diskEntry = loadStaffWorkspaceCache<StaffWorkspaceData>(r);
    if (diskEntry?.data) {
      const purged = purgeClientFromWorkspaceSnapshot(
        diskEntry.data as unknown as WorkspaceDataShape,
        deletedClient,
        deletedCaseIds,
        unlinkedLeadMap,
      ) as unknown as StaffWorkspaceData;
      saveStaffWorkspaceCache(r, purged);
    }
  }
}

function purgeCaseFromAllWorkspaceCaches(
  deletedCaseId: string,
  unlinkedLeadMap: Map<string, Lead>,
): void {
  const rolesToPatch: UserRole[] = ['admin', 'consultor', 'assistente'];
  for (const r of rolesToPatch) {
    const memEntry = staffWorkspaceMemoryCache.get(r);
    if (memEntry) {
      const purged = purgeCaseFromWorkspaceSnapshot(
        memEntry.data as unknown as WorkspaceDataShape,
        deletedCaseId,
        unlinkedLeadMap,
      ) as unknown as StaffWorkspaceData;
      staffWorkspaceMemoryCache.set(r, { fetchedAtMs: memEntry.fetchedAtMs, data: purged });
      saveStaffWorkspaceCache(r, purged);
      continue;
    }
    const diskEntry = loadStaffWorkspaceCache<StaffWorkspaceData>(r);
    if (diskEntry?.data) {
      const purged = purgeCaseFromWorkspaceSnapshot(
        diskEntry.data as unknown as WorkspaceDataShape,
        deletedCaseId,
        unlinkedLeadMap,
      ) as unknown as StaffWorkspaceData;
      saveStaffWorkspaceCache(r, purged);
    }
  }
}

export async function deleteClientCascadeAudited(params: {
  client: Client;
  dependents?: Dependent[];
  cases?: Case[];
  caseFinancials?: CaseFinancialSummary[];
  caseDocuments?: CaseDocument[];
  tasks?: Task[];
  deadlines?: Deadline[];
  appointments?: Appointment[];
  communicationLogs?: CommunicationLog[];
  viabilityAssessments?: ViabilityAssessment[];
  budgets?: Budget[];
  financialRecords?: FinancialRecord[];
  generatedDocuments?: GeneratedDocument[];
  leads?: Lead[];
  role: UserRole;
  lgpdJustification?: string;
}): Promise<number> {
  const {
    client,
    dependents = [],
    cases = [],
    caseFinancials = [],
    caseDocuments = [],
    tasks = [],
    deadlines = [],
    appointments = [],
    communicationLogs = [],
    viabilityAssessments = [],
    budgets = [],
    financialRecords = [],
    generatedDocuments = [],
    leads = [],
    role,
    lgpdJustification,
  } = params;
  if (role !== 'admin' && role !== 'consultor') {
    throw new Error('Apenas administradores ou consultores podem excluir definitivamente um cliente.');
  }

  const nowIso = new Date().toISOString();

  // DEV E2E mode: executa exatamente a mesma limpeza completa em cascata no dataset E2E
  if (import.meta.env.DEV && isDevE2eActive()) {
    const ds = getDevE2eDataset();
    const dsList = <T,>(k: string): T[] => (ds[k] || []) as T[];
    const plan = collectClientCascadeDeletionPlan({
      client,
      cases: mergeUniqueById(cases, dsList<Case>('cases')),
      dependents: mergeUniqueById(dependents, dsList<Dependent>('dependents')),
      caseFinancials: [
        ...caseFinancials,
        ...dsList<CaseFinancialSummary>('caseFinancials'),
      ],
      caseDocuments: mergeUniqueById(caseDocuments, dsList<CaseDocument>('caseDocuments')),
      tasks: mergeUniqueById(tasks, dsList<Task>('tasks')),
      deadlines: mergeUniqueById(deadlines, dsList<Deadline>('deadlines')),
      appointments: mergeUniqueById(appointments, dsList<Appointment>('appointments')),
      communicationLogs: mergeUniqueById(communicationLogs, dsList<CommunicationLog>('communicationLogs')),
      viabilityAssessments: mergeUniqueById(viabilityAssessments, dsList<ViabilityAssessment>('viabilityAssessments')),
      budgets: mergeUniqueById(budgets, dsList<Budget>('budgets')),
      financialRecords: mergeUniqueById(financialRecords, dsList<FinancialRecord>('financialRecords')),
      generatedDocuments: mergeUniqueById(generatedDocuments, dsList<GeneratedDocument>('generatedDocuments')),
      clientNotifications: dsList<{ id: string; clientId?: string; caseId?: string }>('clientNotifications'),
      fcmTokens: dsList<{ id: string; clientId?: string; uid?: string }>('fcmTokens'),
    });

    const delList = (col: string, ids: string[]): number => {
      for (const id of ids) {
        devE2eDeleteDocument(col, id);
      }
      return ids.length;
    };

    const deletedCount =
      delList('dependents', plan.dependentIds) +
      delList('caseDocuments', plan.caseDocumentIds) +
      delList('tasks', plan.taskIds) +
      delList('deadlines', plan.deadlineIds) +
      delList('appointments', plan.appointmentIds) +
      delList('communicationLogs', plan.communicationLogIds) +
      delList('viabilityAssessments', plan.viabilityAssessmentIds) +
      delList('budgets', plan.budgetIds) +
      delList('financialRecords', plan.financialRecordIds) +
      delList('generatedDocuments', plan.generatedDocumentIds) +
      delList('clientNotifications', plan.clientNotificationIds) +
      delList('fcmTokens', plan.fcmTokenIds) +
      delList('caseFinancials', plan.caseFinancialIds) +
      delList('cases', plan.caseIds);

    const caseIdSet = new Set(plan.caseIds);
    const unlinkedLeadMap = new Map<string, Lead>();
    for (const lead of mergeUniqueById(leads, dsList<Lead>('leads'))) {
      const patch = buildUnlinkedLeadPatchAfterClientDelete(lead, client, caseIdSet, nowIso);
      if (patch) {
        devE2eSaveDocument('leads', patch.leadId, patch.patchedLead as unknown as Record<string, unknown>, false);
        unlinkedLeadMap.set(patch.leadId, patch.patchedLead);
      }
    }

    for (const userDoc of dsList<UserProfile>('users')) {
      const decision = evaluateUserCleanupAfterClientDelete(userDoc, client);
      if (decision?.shouldUnlinkUserDoc) {
        devE2eSaveDocument(
          'users',
          decision.uid,
          {
            ...userDoc,
            clientId: '',
            ...(decision.nextStatus ? { status: decision.nextStatus } : {}),
            updatedAt: nowIso,
          } as unknown as Record<string, unknown>,
          false,
        );
        if (decision.shouldCleanupPresenceAndSubcollections) {
          devE2eDeleteDocument('userPresence', decision.uid);
        }
      }
    }

    devE2eDeleteDocument('clients', client.id);
    purgeClientFromAllWorkspaceCaches(client, caseIdSet, unlinkedLeadMap);
    return deletedCount;
  }

  // 1) Consulta direta no Firestore para descobrir TODOS os registros vinculados (mesmo fora do limite do workspace em memória)
  const [
    dbCases,
    dbDependents,
    dbCaseFinancialsByClient,
    dbCaseDocumentsByClient,
    dbTasksByClient,
    dbDeadlinesByClient,
    dbAppointmentsByClient,
    dbCommLogsByClient,
    dbCommLogsByUserId,
    dbViabilityByClient,
    dbBudgetsByClient,
    dbFinancialsByClient,
    dbGenDocsByClient,
    dbNotificationsByClient,
    dbFcmByClient,
    dbFcmByUid,
  ] = await Promise.all([
    queryCollectionDocsSafe<Case>('cases', 'clientId', client.id),
    queryCollectionDocsSafe<Dependent>('dependents', 'clientId', client.id),
    queryCollectionDocsSafe<CaseFinancialSummary & { id: string }>('caseFinancials', 'clientId', client.id),
    queryCollectionDocsSafe<CaseDocument>('caseDocuments', 'clientId', client.id),
    queryCollectionDocsSafe<Task>('tasks', 'clientId', client.id),
    queryCollectionDocsSafe<Deadline>('deadlines', 'clientId', client.id),
    queryCollectionDocsSafe<Appointment>('appointments', 'clientId', client.id),
    queryCollectionDocsSafe<CommunicationLog>('communicationLogs', 'clientId', client.id),
    client.userId ? queryCollectionDocsSafe<CommunicationLog>('communicationLogs', 'clientId', client.userId) : Promise.resolve([]),
    queryCollectionDocsSafe<ViabilityAssessment>('viabilityAssessments', 'clientId', client.id),
    queryCollectionDocsSafe<Budget>('budgets', 'clientId', client.id),
    queryCollectionDocsSafe<FinancialRecord>('financialRecords', 'clientId', client.id),
    queryCollectionDocsSafe<GeneratedDocument>('generatedDocuments', 'clientId', client.id),
    queryCollectionDocsSafe<{ id: string; clientId?: string; caseId?: string }>('clientNotifications', 'clientId', client.id),
    queryCollectionDocsSafe<{ id: string; clientId?: string; uid?: string }>('fcmTokens', 'clientId', client.id),
    client.userId ? queryCollectionDocsSafe<{ id: string; clientId?: string; uid?: string }>('fcmTokens', 'uid', client.userId) : Promise.resolve([]),
  ]);

  const allCases = mergeUniqueById(cases, dbCases);
  const discoveredCaseIds = Array.from(new Set(allCases.filter((c) => c.clientId === client.id).map((c) => c.id)));

  // 2) Consulta secundária por `caseId` para pegar documentos legados sem `clientId` preenchido
  const perCaseQueries = await Promise.all(
    discoveredCaseIds.map(async (cid) => {
      const [
        cDocs,
        cTasks,
        cDeadlines,
        cAppts,
        cLogs,
        cAssess,
        cBudgets,
        cFins,
        cGenDocs,
        cNotifs,
      ] = await Promise.all([
        queryCollectionDocsSafe<CaseDocument>('caseDocuments', 'caseId', cid),
        queryCollectionDocsSafe<Task>('tasks', 'caseId', cid),
        queryCollectionDocsSafe<Deadline>('deadlines', 'caseId', cid),
        queryCollectionDocsSafe<Appointment>('appointments', 'caseId', cid),
        queryCollectionDocsSafe<CommunicationLog>('communicationLogs', 'caseId', cid),
        queryCollectionDocsSafe<ViabilityAssessment>('viabilityAssessments', 'caseId', cid),
        queryCollectionDocsSafe<Budget>('budgets', 'caseId', cid),
        queryCollectionDocsSafe<FinancialRecord>('financialRecords', 'caseId', cid),
        queryCollectionDocsSafe<GeneratedDocument>('generatedDocuments', 'caseId', cid),
        queryCollectionDocsSafe<{ id: string; clientId?: string; caseId?: string }>('clientNotifications', 'caseId', cid),
      ]);
      return { cDocs, cTasks, cDeadlines, cAppts, cLogs, cAssess, cBudgets, cFins, cGenDocs, cNotifs };
    }),
  );

  const plan = collectClientCascadeDeletionPlan({
    client,
    cases: allCases,
    dependents: mergeUniqueById(dependents, dbDependents),
    caseFinancials: [...caseFinancials, ...dbCaseFinancialsByClient],
    caseDocuments: mergeUniqueById(caseDocuments, dbCaseDocumentsByClient, ...perCaseQueries.map((x) => x.cDocs)),
    tasks: mergeUniqueById(tasks, dbTasksByClient, ...perCaseQueries.map((x) => x.cTasks)),
    deadlines: mergeUniqueById(deadlines, dbDeadlinesByClient, ...perCaseQueries.map((x) => x.cDeadlines)),
    appointments: mergeUniqueById(appointments, dbAppointmentsByClient, ...perCaseQueries.map((x) => x.cAppts)),
    communicationLogs: mergeUniqueById(
      communicationLogs,
      dbCommLogsByClient,
      dbCommLogsByUserId,
      ...perCaseQueries.map((x) => x.cLogs),
    ),
    viabilityAssessments: mergeUniqueById(
      viabilityAssessments,
      dbViabilityByClient,
      ...perCaseQueries.map((x) => x.cAssess),
    ),
    budgets: mergeUniqueById(budgets, dbBudgetsByClient, ...perCaseQueries.map((x) => x.cBudgets)),
    financialRecords: mergeUniqueById(
      financialRecords,
      dbFinancialsByClient,
      ...perCaseQueries.map((x) => x.cFins),
    ),
    generatedDocuments: mergeUniqueById(
      generatedDocuments,
      dbGenDocsByClient,
      ...perCaseQueries.map((x) => x.cGenDocs),
    ),
    clientNotifications: mergeUniqueById(dbNotificationsByClient, ...perCaseQueries.map((x) => x.cNotifs)),
    fcmTokens: mergeUniqueById(dbFcmByClient, dbFcmByUid),
  });

  let deleted = 0;

  // 3) Remove arquivos enviados associados aos documentos do cliente (best-effort)
  if (plan.caseDocumentUploadUrls.length > 0) {
    await Promise.all(plan.caseDocumentUploadUrls.map((url) => cleanupServerUploadUrl(url)));
  }

  const delIds = async (col: string, ids: string[], ignoreErrors = false) => {
    for (const id of ids) {
      try {
        const removed = await deleteDocSafeIgnoreMissing(col, id);
        if (removed) deleted += 1;
      } catch (err) {
        if (!ignoreErrors) throw err;
      }
    }
  };

  await Promise.all([
    delIds('dependents', plan.dependentIds),
    delIds('caseDocuments', plan.caseDocumentIds),
    delIds('tasks', plan.taskIds),
    delIds('deadlines', plan.deadlineIds),
    delIds('appointments', plan.appointmentIds),
    delIds('communicationLogs', plan.communicationLogIds),
    delIds('viabilityAssessments', plan.viabilityAssessmentIds),
    delIds('budgets', plan.budgetIds),
    delIds('financialRecords', plan.financialRecordIds),
    delIds('generatedDocuments', plan.generatedDocumentIds),
    delIds('clientNotifications', plan.clientNotificationIds, true),
    delIds('fcmTokens', plan.fcmTokenIds, true),
    delIds('caseFinancials', plan.caseFinancialIds, true),
    delIds('cases', plan.caseIds),
  ]);

  // 4) Desvincula leads convertidos para eliminar inconsistências ("lead fechado sem ficha")
  const caseIdSet = new Set(plan.caseIds);
  const [dbLeadsByClientId, dbLeadsByEmail, ...dbLeadsByCaseIds] = await Promise.all([
    queryCollectionDocsSafe<Lead>('leads', 'convertedClientId', client.id),
    client.email ? queryCollectionDocsSafe<Lead>('leads', 'email', client.email.trim().toLowerCase()) : Promise.resolve([]),
    ...plan.caseIds.map((cid) => queryCollectionDocsSafe<Lead>('leads', 'convertedCaseId', cid)),
  ]);
  const cachedLeads = Array.from(staffWorkspaceMemoryCache.values()).flatMap((entry) => entry.data.leads || []);
  const candidateLeads = mergeUniqueById(leads, cachedLeads, dbLeadsByClientId, dbLeadsByEmail, ...dbLeadsByCaseIds);
  const unlinkedLeadMap = new Map<string, Lead>();

  for (const lead of candidateLeads) {
    const patch = buildUnlinkedLeadPatchAfterClientDelete(lead, client, caseIdSet, nowIso);
    if (!patch) continue;
    try {
      await updateDoc(doc(db, 'leads', patch.leadId), {
        statusFunil: patch.nextStatusFunil,
        notas: patch.nextNotas,
        convertedClientId: deleteField(),
        convertedCaseId: deleteField(),
        updatedAt: patch.updatedAt,
      });
      unlinkedLeadMap.set(patch.leadId, patch.patchedLead);
    } catch {
      // Non-blocking: mantém integridade mesmo se lead já foi excluído
    }
  }

  // 5) Desvincula conta de portal (users/{uid}) e limpa presença/subcoleções órfãs do cliente
  const [dbUsersByClientId, dbUsersByEmail, directUserSnap] = await Promise.all([
    queryCollectionDocsSafe<UserProfile>('users', 'clientId', client.id),
    client.email ? queryCollectionDocsSafe<UserProfile>('users', 'email', client.email.trim().toLowerCase()) : Promise.resolve([]),
    client.userId ? getDoc(doc(db, 'users', client.userId)).catch(() => null) : Promise.resolve(null),
  ]);
  const userCandidatesMap = new Map<string, UserProfile>();
  for (const u of [...dbUsersByClientId, ...dbUsersByEmail]) {
    const uid = u.uid || u.id;
    if (uid) userCandidatesMap.set(uid, { ...u, uid });
  }
  if (directUserSnap && directUserSnap.exists()) {
    const data = directUserSnap.data() as UserProfile;
    userCandidatesMap.set(directUserSnap.id, { ...data, uid: data.uid || directUserSnap.id });
  }

  let unlinkedUsersCount = 0;
  for (const userDoc of userCandidatesMap.values()) {
    const decision = evaluateUserCleanupAfterClientDelete(userDoc, client);
    if (!decision) continue;
    if (decision.shouldUnlinkUserDoc) {
      try {
        await updateDoc(doc(db, 'users', decision.uid), {
          clientId: '',
          ...(decision.nextStatus ? { status: decision.nextStatus } : {}),
          updatedAt: nowIso,
        });
        unlinkedUsersCount += 1;
      } catch {
        // Non-blocking para consultor sem permissão em perfil específico
      }
    }
    if (decision.shouldCleanupPresenceAndSubcollections && role === 'admin') {
      await Promise.all([
        deleteDocSafeIgnoreMissing('userPresence', decision.uid).catch(() => false),
        getDocs(collection(db, 'users', decision.uid, 'identityDocuments'))
          .then((snap) => Promise.all(snap.docs.map((d) => deleteDoc(d.ref).catch(() => undefined))))
          .catch(() => undefined),
        getDocs(collection(db, 'users', decision.uid, 'costSimulations'))
          .then((snap) => Promise.all(snap.docs.map((d) => deleteDoc(d.ref).catch(() => undefined))))
          .catch(() => undefined),
      ]);
    }
  }

  // 6) Exclui o registro principal do cliente e limpa todos os caches imediatamente
  await deleteDocSafeIgnoreMissing('clients', client.id);
  purgeClientFromAllWorkspaceCaches(client, caseIdSet, unlinkedLeadMap);
  markWorkspaceCollectionsDirty([
    'clients',
    'dependents',
    'cases',
    'caseFinancials',
    'caseDocuments',
    'tasks',
    'deadlines',
    'appointments',
    'communicationLogs',
    'viabilityAssessments',
    'budgets',
    'financialRecords',
    'generatedDocuments',
    'leads',
    'staffUsers',
  ]);
  await registrarAuditoria(
    lgpdJustification ? 'Exclusão LGPD Cliente' : 'Exclusão em Cascata Cliente',
    'clients',
    client.id,
    'exclusao_cliente',
    { nome: client.nomeCompleto, email: client.email },
    {
      deletedRelatedCount: deleted,
      unlinkedLeadsCount: unlinkedLeadMap.size,
      unlinkedUsersCount,
      lgpdJustification: lgpdJustification || 'Confirmado no painel',
    },
    role,
  );
  return deleted;
}

export async function deleteCaseCascadeAudited(params: {
  caseItem: Case;
  caseFinancials?: CaseFinancialSummary[];
  caseDocuments?: CaseDocument[];
  tasks?: Task[];
  deadlines?: Deadline[];
  appointments?: Appointment[];
  communicationLogs?: CommunicationLog[];
  viabilityAssessments?: ViabilityAssessment[];
  budgets?: Budget[];
  financialRecords?: FinancialRecord[];
  generatedDocuments?: GeneratedDocument[];
  leads?: Lead[];
  role: UserRole;
}): Promise<number> {
  const {
    caseItem,
    caseFinancials = [],
    caseDocuments = [],
    tasks = [],
    deadlines = [],
    appointments = [],
    communicationLogs = [],
    viabilityAssessments = [],
    budgets = [],
    financialRecords = [],
    generatedDocuments = [],
    leads = [],
    role,
  } = params;

  if (role !== 'admin' && role !== 'consultor') {
    throw new Error('Apenas administradores ou consultores podem excluir casos.');
  }

  const nowIso = new Date().toISOString();

  if (import.meta.env.DEV && isDevE2eActive()) {
    const ds = getDevE2eDataset();
    const dsList = <T,>(k: string): T[] => (ds[k] || []) as T[];
    const delByCase = <T extends { id: string; caseId?: string }>(col: string, memList: T[]): number => {
      const merged = mergeUniqueById(memList, dsList<T>(col)).filter((i) => i.caseId === caseItem.id);
      for (const item of merged) {
        devE2eDeleteDocument(col, item.id);
      }
      return merged.length;
    };
    const deletedCount =
      delByCase('caseDocuments', caseDocuments) +
      delByCase('tasks', tasks) +
      delByCase('deadlines', deadlines) +
      delByCase('appointments', appointments) +
      delByCase('communicationLogs', communicationLogs) +
      delByCase('viabilityAssessments', viabilityAssessments) +
      delByCase('budgets', budgets) +
      delByCase('financialRecords', financialRecords) +
      delByCase('generatedDocuments', generatedDocuments) +
      delByCase('clientNotifications', []);

    devE2eDeleteDocument('caseFinancials', caseItem.id);
    devE2eDeleteDocument('cases', caseItem.id);

    const unlinkedLeadMap = new Map<string, Lead>();
    for (const lead of mergeUniqueById(leads, dsList<Lead>('leads'))) {
      const patch = buildUnlinkedLeadPatchAfterCaseDelete(lead, caseItem.id, nowIso);
      if (patch) {
        devE2eSaveDocument('leads', patch.leadId, patch.patchedLead as unknown as Record<string, unknown>, false);
        unlinkedLeadMap.set(patch.leadId, patch.patchedLead);
      }
    }
    purgeCaseFromAllWorkspaceCaches(caseItem.id, unlinkedLeadMap);
    return deletedCount;
  }

  const [
    dbDocs,
    dbTasks,
    dbDeadlines,
    dbAppts,
    dbLogs,
    dbAssess,
    dbBudgets,
    dbFins,
    dbGenDocs,
    dbNotifs,
    dbLeads,
  ] = await Promise.all([
    queryCollectionDocsSafe<CaseDocument>('caseDocuments', 'caseId', caseItem.id),
    queryCollectionDocsSafe<Task>('tasks', 'caseId', caseItem.id),
    queryCollectionDocsSafe<Deadline>('deadlines', 'caseId', caseItem.id),
    queryCollectionDocsSafe<Appointment>('appointments', 'caseId', caseItem.id),
    queryCollectionDocsSafe<CommunicationLog>('communicationLogs', 'caseId', caseItem.id),
    queryCollectionDocsSafe<ViabilityAssessment>('viabilityAssessments', 'caseId', caseItem.id),
    queryCollectionDocsSafe<Budget>('budgets', 'caseId', caseItem.id),
    queryCollectionDocsSafe<FinancialRecord>('financialRecords', 'caseId', caseItem.id),
    queryCollectionDocsSafe<GeneratedDocument>('generatedDocuments', 'caseId', caseItem.id),
    queryCollectionDocsSafe<{ id: string; caseId?: string }>('clientNotifications', 'caseId', caseItem.id),
    queryCollectionDocsSafe<Lead>('leads', 'convertedCaseId', caseItem.id),
  ]);

  let deleted = 0;

  const allCaseDocs = mergeUniqueById(caseDocuments, dbDocs).filter((i) => i.caseId === caseItem.id);
  await Promise.all(
    allCaseDocs
      .map((d) => d.arquivoUrl)
      .filter((u): u is string => Boolean(u && u.trim()))
      .map((u) => cleanupServerUploadUrl(u)),
  );

  const delColByCase = async <T extends { id: string; caseId?: string }>(
    col: string,
    memList: T[],
    dbList: T[],
    ignoreErrors = false,
  ) => {
    const merged = mergeUniqueById(memList, dbList).filter((i) => i.caseId === caseItem.id);
    for (const item of merged) {
      try {
        const removed = await deleteDocSafeIgnoreMissing(col, item.id);
        if (removed) deleted += 1;
      } catch (err) {
        if (!ignoreErrors) throw err;
      }
    }
  };

  const caseFinIds = new Set<string>([caseItem.id]);
  for (const cf of caseFinancials) {
    if (cf.caseId === caseItem.id) caseFinIds.add(cf.caseId);
  }

  await Promise.all([
    delColByCase('caseDocuments', caseDocuments, dbDocs),
    delColByCase('tasks', tasks, dbTasks),
    delColByCase('deadlines', deadlines, dbDeadlines),
    delColByCase('appointments', appointments, dbAppts),
    delColByCase('communicationLogs', communicationLogs, dbLogs),
    delColByCase('viabilityAssessments', viabilityAssessments, dbAssess),
    delColByCase('budgets', budgets, dbBudgets),
    delColByCase('financialRecords', financialRecords, dbFins),
    delColByCase('generatedDocuments', generatedDocuments, dbGenDocs),
    delColByCase('clientNotifications', [], dbNotifs, true),
    ...Array.from(caseFinIds).map(async (cfId) => {
      const removed = await deleteDocSafeIgnoreMissing('caseFinancials', cfId).catch(() => false);
      if (removed) deleted += 1;
    }),
  ]);

  const unlinkedLeadMap = new Map<string, Lead>();
  const cachedLeads = Array.from(staffWorkspaceMemoryCache.values()).flatMap((entry) => entry.data.leads || []);
  for (const lead of mergeUniqueById(leads, cachedLeads, dbLeads)) {
    const patch = buildUnlinkedLeadPatchAfterCaseDelete(lead, caseItem.id, nowIso);
    if (!patch) continue;
    try {
      await updateDoc(doc(db, 'leads', patch.leadId), {
        convertedCaseId: deleteField(),
        updatedAt: patch.updatedAt,
      });
      unlinkedLeadMap.set(patch.leadId, patch.patchedLead);
    } catch {
      // Non-blocking
    }
  }

  await deleteDocSafeIgnoreMissing('cases', caseItem.id);
  purgeCaseFromAllWorkspaceCaches(caseItem.id, unlinkedLeadMap);
  markWorkspaceCollectionsDirty([
    'cases',
    'caseFinancials',
    'caseDocuments',
    'tasks',
    'deadlines',
    'appointments',
    'communicationLogs',
    'viabilityAssessments',
    'budgets',
    'financialRecords',
    'generatedDocuments',
    'leads',
  ]);
  await registrarAuditoria(
    'Excluir Caso',
    'cases',
    caseItem.id,
    'exclusao_cascata_caso',
    {
      titulo: caseItem.titulo,
      clientId: caseItem.clientId,
      etapaPipeline: caseItem.etapaPipeline,
      statusSermig: caseItem.statusSermig,
    },
    { deletedRelatedCount: deleted },
    role,
  );
  return deleted;
}

// =============================================================================
// Specific Domain Helpers
// =============================================================================
export async function fetchUsersList(): Promise<UserProfile[]> {
  try {
    const snap = await safeGetDocs(query(collection(db, 'users'), limit(150)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function fetchBancarioConfigAdmin(): Promise<BancarioConfig> {
  try {
    const snap = await safeGetDoc(doc(db, 'config', 'bancario'));
    if (!snap.exists()) {
      return { dados_bancarios_br: '', dados_bancarios_cl: '', dados_wise: '' };
    }
    return snap.data() as BancarioConfig;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'config/bancario');
  }
}

export async function saveBancarioConfigAdmin(data: BancarioConfig, antes: BancarioConfig): Promise<void> {
  const validated = validateBancarioConfigPayload(data);
  await executeValidatedAdminWrite('config/bancario', OperationType.WRITE, async () => {
    await setDoc(doc(db, 'config', 'bancario'), validated);
  });
  await registrarAuditoria('Atualizar', 'config', 'bancario', 'dados_bancarios', antes, validated, 'admin');
}

export async function saveEmpresaConfigAdmin(data: EmpresaConfig, antes: EmpresaConfig): Promise<void> {
  const validated = validateEmpresaConfigPayload(data);
  await executeValidatedAdminWrite('config/empresa', OperationType.WRITE, async () => {
    await setDoc(doc(db, 'config', 'empresa'), validated);
  });
  await registrarAuditoria('Atualizar', 'config', 'empresa', 'configuracao_geral', antes, validated, 'admin');
}

export async function syncPartnerAndPublic(partner: Partner, isNew: boolean, role: UserRole): Promise<void> {
  const cleanLogoUrl = (partner.logoUrl || '').trim().slice(0, 800000);
  const cleanFotoProfissionalUrl = (partner.fotoProfissionalUrl || '').trim().slice(0, 800000);
  const cleanSelos = Array.isArray(partner.selosValidacao)
    ? Array.from(
        new Set(
          partner.selosValidacao
            .map((s) => (typeof s === 'string' ? s.trim().slice(0, 80) : ''))
            .filter(Boolean),
        ),
      ).slice(0, 8)
    : undefined;
  const nowIso = new Date().toISOString();
  const isMarkedDeleted = partner.deleted === true || Boolean(partner.deletedAt);
  const partnerToSave: Partner = {
    ...partner,
    logoUrl: cleanLogoUrl,
    ...(cleanFotoProfissionalUrl ? { fotoProfissionalUrl: cleanFotoProfissionalUrl } : { fotoProfissionalUrl: '' }),
    ...(cleanSelos ? { selosValidacao: cleanSelos } : {}),
    ...(isMarkedDeleted
      ? {
          deleted: true,
          deletedAt: partner.deletedAt || nowIso,
          recomendadoAosClientes: false,
          statusHomologacao: 'Não Indicado/Suspenso' as const,
        }
      : {}),
  };

  await saveDocumentAudited('partners', partnerToSave.id, partnerToSave as unknown as Record<string, unknown>, isNew, role);
  if (import.meta.env.DEV && isDevE2eActive()) {
    return;
  }
  const pubRef = doc(db, 'partnersPublic', partnerToSave.id);
  if (isPartnerPubliclyVisible(partnerToSave)) {
    const pubPayload: PartnerPublic = sanitizeFirestoreData({
      id: partnerToSave.id,
      nome: partnerToSave.nome,
      ...(partnerToSave.tipoParceiro ? { tipoParceiro: partnerToSave.tipoParceiro } : {}),
      categoria: partnerToSave.categoria,
      pais: partnerToSave.pais,
      cidadeRegiao: partnerToSave.cidadeRegiao,
      whatsapp: partnerToSave.whatsapp,
      siteInstagram: partnerToSave.siteInstagram,
      logoUrl: cleanLogoUrl,
      ...(cleanFotoProfissionalUrl ? { fotoProfissionalUrl: cleanFotoProfissionalUrl } : {}),
      ...(cleanSelos && cleanSelos.length > 0 ? { selosValidacao: cleanSelos } : {}),
      avaliacao: partnerToSave.avaliacao,
      descricaoPublica: partnerToSave.descricaoPublica || partnerToSave.condicoesParceria || '',
      recomendadoAosClientes: true,
      statusHomologacao: 'Ativo/Indicado',
      updatedAt: nowIso,
    });
    await setDoc(pubRef, pubPayload);
  } else {
    const performUnpublish = async () => {
      await deleteDoc(pubRef);
    };
    try {
      await performUnpublish();
    } catch (err) {
      const code = (err as { code?: string } | null)?.code || '';
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      if (!code.includes('not-found') && !msg.includes('not-found')) {
        const currentUser = auth.currentUser;
        if (isFirestorePermissionError(err) && currentUser) {
          await currentUser.getIdToken(true);
          if (isPrimaryAdminEmail(currentUser.email)) {
            clearAdminVerificationCache();
            await verifyAndEnsureAdminAccess(currentUser, { force: true });
          }
          await performUnpublish();
        } else {
          handleFirestoreError(err, OperationType.DELETE, `partnersPublic/${partnerToSave.id}`);
        }
      }
    }

    if (isMarkedDeleted) {
      await cascadeUnlinkProposalsForPartner(partnerToSave, [], nowIso).catch(() => undefined);
    }
    removePartnerFromOfflineSnapshot(partnerToSave.id);
  }
}

export type StaffWorkspaceData = {
  leads: Lead[];
  clients: Client[];
  dependents: Dependent[];
  cases: Case[];
  caseFinancials: CaseFinancialSummary[];
  caseDocuments: CaseDocument[];
  tasks: Task[];
  deadlines: Deadline[];
  appointments: Appointment[];
  communicationLogs: CommunicationLog[];
  viabilityAssessments: ViabilityAssessment[];
  budgets: Budget[];
  financialRecords: FinancialRecord[];
  partners: Partner[];
  partnerProposals: PartnerProposal[];
  messageTemplates: MessageTemplate[];
  documentTemplates: DocumentTemplate[];
  generatedDocuments: GeneratedDocument[];
  auditLogs: AuditLog[];
  staffUsers: UserProfile[];
};

const staffWorkspaceMemoryCache = new Map<string, { fetchedAtMs: number; data: StaffWorkspaceData }>();
const staffWorkspaceInFlight = new Map<string, Promise<StaffWorkspaceData>>();
const workspaceDirtyTracker = createDirtyCollectionTracker();

export function markWorkspaceCollectionsDirty(collectionNames: string[]): void {
  workspaceDirtyTracker.markMany(collectionNames);
}

export function syncWorkspaceUpsert(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>,
  merge: boolean,
): void {
  patchCachedWorkspacesUpsert(collectionName, docId, data, merge);
}

export function syncWorkspaceDelete(collectionName: string, docId: string): void {
  patchCachedWorkspacesDelete(collectionName, docId);
}

function patchCachedWorkspacesUpsert(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>,
  merge: boolean,
): void {
  let patchedMemory = false;
  for (const [cachedRole, entry] of staffWorkspaceMemoryCache.entries()) {
    const updated = applyWorkspaceDocumentUpsert(
      entry.data as unknown as WorkspaceDataShape,
      collectionName,
      docId,
      data,
      { merge },
    ) as unknown as StaffWorkspaceData;
    if (updated !== entry.data) {
      staffWorkspaceMemoryCache.set(cachedRole, { fetchedAtMs: entry.fetchedAtMs, data: updated });
      saveStaffWorkspaceCache(cachedRole, updated);
      patchedMemory = true;
    }
  }
  // Atualiza também caches persistidos em localStorage (ex.: diagnóstico concluído antes de abrir /painel)
  for (const diskRole of ['admin', 'consultor', 'assistente'] as const) {
    if (staffWorkspaceMemoryCache.has(diskRole)) continue;
    const diskEntry = loadStaffWorkspaceCache<StaffWorkspaceData>(diskRole);
    if (!diskEntry?.data) continue;
    const updated = applyWorkspaceDocumentUpsert(
      diskEntry.data as unknown as WorkspaceDataShape,
      collectionName,
      docId,
      data,
      { merge },
    ) as unknown as StaffWorkspaceData;
    if (updated !== diskEntry.data) {
      saveStaffWorkspaceCache(diskRole, updated);
    }
  }
  if (!patchedMemory) {
    workspaceDirtyTracker.mark(collectionName);
  }
}

function patchCachedWorkspacesDelete(collectionName: string, docId: string): void {
  let patchedMemory = false;
  for (const [cachedRole, entry] of staffWorkspaceMemoryCache.entries()) {
    const updated = applyWorkspaceDocumentDelete(
      entry.data as unknown as WorkspaceDataShape,
      collectionName,
      docId,
    ) as unknown as StaffWorkspaceData;
    if (updated !== entry.data) {
      staffWorkspaceMemoryCache.set(cachedRole, { fetchedAtMs: entry.fetchedAtMs, data: updated });
      saveStaffWorkspaceCache(cachedRole, updated);
      patchedMemory = true;
    }
  }
  for (const diskRole of ['admin', 'consultor', 'assistente'] as const) {
    if (staffWorkspaceMemoryCache.has(diskRole)) continue;
    const diskEntry = loadStaffWorkspaceCache<StaffWorkspaceData>(diskRole);
    if (!diskEntry?.data) continue;
    const updated = applyWorkspaceDocumentDelete(
      diskEntry.data as unknown as WorkspaceDataShape,
      collectionName,
      docId,
    ) as unknown as StaffWorkspaceData;
    if (updated !== diskEntry.data) {
      saveStaffWorkspaceCache(diskRole, updated);
    }
  }
  if (!patchedMemory) {
    workspaceDirtyTracker.mark(collectionName);
  }
}

export function invalidateStaffWorkspaceCache(role?: UserRole): void {
  if (role) {
    staffWorkspaceMemoryCache.delete(role);
  } else {
    staffWorkspaceMemoryCache.clear();
  }
}

export async function fetchStaffWorkspaceData(
  role: UserRole,
  options?: { force?: boolean; incremental?: boolean },
): Promise<StaffWorkspaceData> {
  const canSeeFinance = role === 'admin' || role === 'consultor';

  if (import.meta.env.DEV && isDevE2eActive()) {
    const ds = getDevE2eDataset();
    const list = <T,>(k: string): T[] => ((ds[k] || []) as T[]);
    return {
      leads: list<Lead>('leads'),
      clients: list<Client>('clients'),
      dependents: list<Dependent>('dependents'),
      cases: list<Case>('cases'),
      caseFinancials: canSeeFinance ? list<CaseFinancialSummary>('caseFinancials') : [],
      caseDocuments: list<CaseDocument>('caseDocuments'),
      tasks: list<Task>('tasks'),
      deadlines: list<Deadline>('deadlines'),
      appointments: list<Appointment>('appointments'),
      communicationLogs: list<CommunicationLog>('communicationLogs'),
      viabilityAssessments: list<ViabilityAssessment>('viabilityAssessments'),
      budgets: canSeeFinance ? list<Budget>('budgets') : [],
      financialRecords: canSeeFinance ? list<FinancialRecord>('financialRecords') : [],
      partners: canSeeFinance ? filterActivePartners(list<Partner>('partners')) : [],
      partnerProposals: canSeeFinance
        ? list<Omit<PartnerProposal, 'status'> & { status?: string }>('partnerProposals').map((item) =>
            normalizePartnerProposalRecord(item),
          )
        : [],
      messageTemplates: list<MessageTemplate>('messageTemplates'),
      documentTemplates: list<DocumentTemplate>('documentTemplates'),
      generatedDocuments: list<GeneratedDocument>('generatedDocuments'),
      auditLogs: list<AuditLog>('auditLogs'),
      staffUsers: list<UserProfile>('users'),
    };
  }

  const nowMs = Date.now();
  let memCached = staffWorkspaceMemoryCache.get(role);

  // Hydrate fresh disk snapshot on mount / page reload (0 Firestore reads when < 15 min old!)
  if (!memCached && !options?.force) {
    const diskCached = loadStaffWorkspaceCache<StaffWorkspaceData>(role);
    if (diskCached?.data && isCacheFresh(diskCached.savedAt, STAFF_WORKSPACE_CACHE_TTL_MS, nowMs)) {
      const hydratedTs = Date.parse(diskCached.savedAt) || nowMs;
      memCached = { fetchedAtMs: hydratedTs, data: diskCached.data };
      staffWorkspaceMemoryCache.set(role, memCached);
    }
  }

  // Incremental refresh after a panel save/delete OR when collections were marked dirty outside /painel (ex.: novo diagnóstico):
  // If cache was already patched in-place and no extra dirty collections exist -> 0 Firestore reads!
  // Otherwise, fetch ONLY the 1-3 mutated collections instead of all 21 collections.
  if (!options?.force && memCached && (options?.incremental || workspaceDirtyTracker.size() > 0)) {
    const dirtyKeys = workspaceDirtyTracker.consume();
    if (dirtyKeys.length === 0) {
      return memCached.data;
    }
    if (isQuotaCooldownActive()) {
      return memCached.data;
    }

    const partial: Partial<StaffWorkspaceData> = {};
    const fetchOne = async <T,>(col: string, maxDocs: number, qOverride?: ReturnType<typeof query>): Promise<T[]> => {
      try {
        const snap = await safeGetDocs(qOverride || query(collection(db, col), limit(maxDocs)));
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
      } catch (err) {
        if (isQuotaExceededError(err)) {
          markQuotaExceeded(err instanceof Error ? err.message : String(err));
        }
        return [];
      }
    };

    const tasksToRun: Array<Promise<void>> = [];
    for (const key of dirtyKeys) {
      if (key === 'leads') tasksToRun.push(fetchOne<Lead>('leads', 200).then((r) => { partial.leads = r; }));
      else if (key === 'clients') tasksToRun.push(fetchOne<Client>('clients', 200).then((r) => { partial.clients = r; }));
      else if (key === 'dependents') tasksToRun.push(fetchOne<Dependent>('dependents', 200).then((r) => { partial.dependents = r; }));
      else if (key === 'cases') tasksToRun.push(fetchOne<Case>('cases', 200).then((r) => { partial.cases = r; }));
      else if (key === 'caseDocuments') tasksToRun.push(fetchOne<CaseDocument>('caseDocuments', 250).then((r) => { partial.caseDocuments = r; }));
      else if (key === 'tasks') tasksToRun.push(fetchOne<Task>('tasks', 150).then((r) => { partial.tasks = r; }));
      else if (key === 'deadlines') tasksToRun.push(fetchOne<Deadline>('deadlines', 150).then((r) => { partial.deadlines = r; }));
      else if (key === 'appointments') tasksToRun.push(fetchOne<Appointment>('appointments', 120).then((r) => { partial.appointments = r; }));
      else if (key === 'communicationLogs') tasksToRun.push(fetchOne<CommunicationLog>('communicationLogs', 60).then((r) => { partial.communicationLogs = r; }));
      else if (key === 'viabilityAssessments') tasksToRun.push(fetchOne<ViabilityAssessment>('viabilityAssessments', 120).then((r) => { partial.viabilityAssessments = r; }));
      else if (key === 'messageTemplates') tasksToRun.push(fetchOne<MessageTemplate>('messageTemplates', 60).then((r) => { partial.messageTemplates = r.length > 0 ? r : SEED_MESSAGE_TEMPLATES; }));
      else if (key === 'documentTemplates') tasksToRun.push(fetchOne<DocumentTemplate>('documentTemplates', 60).then((r) => { partial.documentTemplates = r.length > 0 ? normalizeDocumentTemplates(r) : SEED_DOCUMENT_TEMPLATES; }));
      else if (key === 'generatedDocuments') {
        const qOverride = canSeeFinance
          ? undefined
          : query(collection(db, 'generatedDocuments'), where('financeiro', '==', false), limit(150));
        tasksToRun.push(fetchOne<GeneratedDocument>('generatedDocuments', 150, qOverride).then((r) => { partial.generatedDocuments = r; }));
      } else if (key === 'caseFinancials' && canSeeFinance) tasksToRun.push(fetchOne<CaseFinancialSummary>('caseFinancials', 200).then((r) => { partial.caseFinancials = r; }));
      else if (key === 'budgets' && canSeeFinance) tasksToRun.push(fetchOne<Budget>('budgets', 120).then((r) => { partial.budgets = r; }));
      else if (key === 'financialRecords' && canSeeFinance) tasksToRun.push(fetchOne<FinancialRecord>('financialRecords', 200).then((r) => { partial.financialRecords = r; }));
      else if (key === 'partners' && canSeeFinance) tasksToRun.push(fetchOne<Partner>('partners', 120).then((r) => { partial.partners = filterActivePartners(r); }));
      else if (key === 'partnerProposals' && canSeeFinance) {
        tasksToRun.push(
          fetchOne<PartnerProposal>('partnerProposals', 120).then((r) => {
            partial.partnerProposals = r.map((item) => normalizePartnerProposalRecord(item));
          }),
        );
      } else if (key === 'staffUsers' && canSeeFinance) {
        tasksToRun.push(
          fetchOne<UserProfile & { id?: string }>('users', 100).then((rawUsers) => {
            partial.staffUsers = rawUsers
              .map((u) => ({ ...u, uid: u.uid || u.id || '' }))
              .filter(
                (u) =>
                  Boolean(u.uid) &&
                  (u.role === 'admin' || u.role === 'consultor' || u.role === 'assistente') &&
                  u.status !== 'inativo',
              )
              .sort((a, b) => (a.nome || a.email || '').localeCompare(b.nome || b.email || '', 'pt-BR'));
          }),
        );
      }
    }

    await Promise.all(tasksToRun);
    const merged = mergePartialWorkspaceCollections(
      memCached.data as unknown as WorkspaceDataShape,
      partial as unknown as Partial<WorkspaceDataShape>,
    ) as unknown as StaffWorkspaceData;
    staffWorkspaceMemoryCache.set(role, { fetchedAtMs: nowMs, data: merged });
    saveStaffWorkspaceCache(role, merged);
    return merged;
  }

  if (!options?.force && memCached && nowMs - memCached.fetchedAtMs < STAFF_WORKSPACE_CACHE_TTL_MS) {
    return memCached.data;
  }

  // During quota cooldown (unless user explicitly forces retry), serve local snapshot immediately with 0 Firestore reads
  if (!options?.force && isQuotaCooldownActive()) {
    if (memCached) return memCached.data;
    const diskCached = loadStaffWorkspaceCache<StaffWorkspaceData>(role);
    if (diskCached?.data) {
      staffWorkspaceMemoryCache.set(role, { fetchedAtMs: nowMs, data: diskCached.data });
      return diskCached.data;
    }
  }

  if (options?.force && isQuotaCooldownActive()) {
    clearQuotaCooldown();
  }

  const existingInFlight = staffWorkspaceInFlight.get(role);
  if (existingInFlight) {
    return existingInFlight;
  }

  const runFetch = async (): Promise<StaffWorkspaceData> => {
    workspaceDirtyTracker.clear();
    const previousFallback = memCached?.data || loadStaffWorkspaceCache<StaffWorkspaceData>(role)?.data || null;
    let quotaHitDuringLoad = false;

    const safeList = async <T,>(
      col: string,
      maxDocs: number,
      qOverride?: ReturnType<typeof query>,
      fallbackItems?: T[],
    ): Promise<T[]> => {
      const targetQuery = qOverride || query(collection(db, col), limit(maxDocs));
      try {
        const snap = await safeGetDocs(targetQuery);
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
      } catch (err) {
        if (isQuotaExceededError(err)) {
          quotaHitDuringLoad = true;
          markQuotaExceeded(err instanceof Error ? err.message : String(err));
          return fallbackItems ?? [];
        }
        if (shouldSuppressPermissionError(err, Boolean(auth.currentUser))) {
          return fallbackItems ?? [];
        }
        if (isFirestorePermissionError(err) && auth.currentUser) {
          try {
            await recoverStaffSessionOnce();
            const retrySnap = await safeGetDocs(targetQuery);
            return retrySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
          } catch (retryErr) {
            if (shouldSuppressPermissionError(retryErr, Boolean(auth.currentUser))) {
              return fallbackItems ?? [];
            }
            reportAppError(retryErr, {
              source: 'workspace-load',
              path: col,
              operation: OperationType.LIST,
              userEmail: auth.currentUser?.email || null,
            });
            return fallbackItems ?? [];
          }
        }
        reportAppError(err, {
          source: 'workspace-load',
          path: col,
          operation: OperationType.LIST,
          userEmail: auth.currentUser?.email || null,
        });
        return fallbackItems ?? [];
      }
    };

    const [
      leads,
      clients,
      dependents,
      cases,
      caseDocuments,
      tasks,
      deadlines,
      appointments,
      communicationLogs,
      viabilityAssessments,
      messageTemplates,
      documentTemplates,
      generatedDocuments,
      legacyAuditLogs,
      adminActionLogs,
      caseFinancials,
      budgets,
      financialRecords,
      partners,
      partnerProposals,
      rawUsers,
    ] = await Promise.all([
      safeList<Lead>('leads', 150, undefined, previousFallback?.leads),
      safeList<Client>('clients', 150, undefined, previousFallback?.clients),
      safeList<Dependent>('dependents', 120, undefined, previousFallback?.dependents),
      safeList<Case>('cases', 150, undefined, previousFallback?.cases),
      safeList<CaseDocument>('caseDocuments', 180, undefined, previousFallback?.caseDocuments),
      safeList<Task>('tasks', 100, undefined, previousFallback?.tasks),
      safeList<Deadline>('deadlines', 100, undefined, previousFallback?.deadlines),
      safeList<Appointment>('appointments', 80, undefined, previousFallback?.appointments),
      safeList<CommunicationLog>('communicationLogs', 40, undefined, previousFallback?.communicationLogs),
      safeList<ViabilityAssessment>('viabilityAssessments', 80, undefined, previousFallback?.viabilityAssessments),
      safeList<MessageTemplate>('messageTemplates', 40, undefined, previousFallback?.messageTemplates),
      safeList<DocumentTemplate>('documentTemplates', 40, undefined, previousFallback?.documentTemplates),
      canSeeFinance
        ? safeList<GeneratedDocument>('generatedDocuments', 120, undefined, previousFallback?.generatedDocuments)
        : safeList<GeneratedDocument>(
            'generatedDocuments',
            120,
            query(collection(db, 'generatedDocuments'), where('financeiro', '==', false), limit(120)),
            previousFallback?.generatedDocuments,
          ),
      safeList<AuditLog>(
        'auditLogs',
        25,
        query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(25)),
        [],
      ),
      canSeeFinance ? fetchAdminActionLogs(30) : Promise.resolve([]),
      canSeeFinance
        ? safeList<CaseFinancialSummary>('caseFinancials', 150, undefined, previousFallback?.caseFinancials)
        : Promise.resolve([]),
      canSeeFinance ? safeList<Budget>('budgets', 100, undefined, previousFallback?.budgets) : Promise.resolve([]),
      canSeeFinance
        ? safeList<FinancialRecord>('financialRecords', 150, undefined, previousFallback?.financialRecords)
        : Promise.resolve([]),
      canSeeFinance ? safeList<Partner>('partners', 80, undefined, previousFallback?.partners) : Promise.resolve([]),
      canSeeFinance
        ? safeList<PartnerProposal>('partnerProposals', 80, undefined, previousFallback?.partnerProposals)
        : Promise.resolve([]),
      canSeeFinance
        ? safeList<UserProfile & { id?: string }>('users', 100, undefined, previousFallback?.staffUsers)
        : Promise.resolve([]),
    ]);

    const mergedAuditMap = new Map<string, AuditLog>();
    for (const log of adminActionLogs) {
      mergedAuditMap.set(log.id, { ...log, sourceSubcollection: 'adminAudit/painel/logs' });
    }
    for (const legacy of legacyAuditLogs) {
      if (!mergedAuditMap.has(legacy.id)) {
        mergedAuditMap.set(legacy.id, { ...legacy, sourceSubcollection: 'auditLogs' });
      }
    }
    const auditLogs =
      mergedAuditMap.size > 0
        ? Array.from(mergedAuditMap.values()).sort((a, b) =>
            (b.createdAt || '').localeCompare(a.createdAt || ''),
          )
        : (previousFallback?.auditLogs ?? []);

    const staffUsers: UserProfile[] = rawUsers
      .map((u) => ({
        ...u,
        uid: u.uid || u.id || '',
      }))
      .filter(
        (u) =>
          Boolean(u.uid) &&
          (u.role === 'admin' || u.role === 'consultor' || u.role === 'assistente') &&
          u.status !== 'inativo',
      )
      .sort((a, b) => (a.nome || a.email || '').localeCompare(b.nome || b.email || '', 'pt-BR'));

    const result: StaffWorkspaceData = {
      leads,
      clients,
      dependents,
      cases,
      caseFinancials,
      caseDocuments,
      tasks,
      deadlines,
      appointments,
      communicationLogs,
      viabilityAssessments,
      budgets,
      financialRecords,
      partners: filterActivePartners(partners),
      partnerProposals: partnerProposals.map((item) => normalizePartnerProposalRecord(item)),
      messageTemplates: messageTemplates.length > 0 ? messageTemplates : SEED_MESSAGE_TEMPLATES,
      documentTemplates:
        documentTemplates.length > 0 ? normalizeDocumentTemplates(documentTemplates) : SEED_DOCUMENT_TEMPLATES,
      generatedDocuments,
      auditLogs,
      staffUsers,
    };

    if (quotaHitDuringLoad) {
      reportAppError(new Error('resource-exhausted: cota diária do Firestore atingida'), {
        source: 'workspace-load',
        path: 'workspace',
        operation: OperationType.LIST,
      });
    } else {
      saveStaffWorkspaceCache(role, result);
    }

    staffWorkspaceMemoryCache.set(role, { fetchedAtMs: Date.now(), data: result });
    return result;
  };

  const promise = runFetch().finally(() => {
    staffWorkspaceInFlight.delete(role);
  });
  staffWorkspaceInFlight.set(role, promise);
  return promise;
}

export async function fetchAdminActionLogs(maxDocs = 40): Promise<AuditLog[]> {
  try {
    const q = query(collection(db, 'adminAudit', 'painel', 'logs'), orderBy('createdAt', 'desc'), limit(maxDocs));
    const snap = await safeGetDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AuditLog, 'id'>),
      sourceSubcollection: 'adminAudit/painel/logs' as const,
    }));
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err instanceof Error ? err.message : String(err));
      return [];
    }
    reportAppError(err, {
      source: 'admin-audit-logs',
      path: 'adminAudit/painel/logs',
      operation: OperationType.LIST,
    });
    return [];
  }
}

type ClientPortalPayload = {
  client: Client | null;
  dependents: Dependent[];
  cases: Case[];
  caseDocuments: CaseDocument[];
  deadlines: Deadline[];
  appointments: Appointment[];
  viabilityAssessments: ViabilityAssessment[];
  budgets: Budget[];
  financialRecords: FinancialRecord[];
  generatedDocuments: GeneratedDocument[];
  leads: Lead[];
};

const clientPortalMemoryCache = new Map<string, { fetchedAtMs: number; data: ClientPortalPayload }>();

export function invalidateClientPortalCache(clientId?: string): void {
  if (clientId) {
    clientPortalMemoryCache.delete(clientId);
  } else {
    clientPortalMemoryCache.clear();
  }
}

export async function fetchClientPortalData(
  clientId: string,
  options?: { force?: boolean; skipCaseDocuments?: boolean },
): Promise<ClientPortalPayload> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    const ds = getDevE2eDataset();
    const list = <T,>(key: string) =>
      ((ds[key] || []) as (T & { clientId?: string })[]).filter(
        (item) => !item.clientId || item.clientId === clientId,
      ) as T[];
    const client =
      ((ds.clients || []) as Client[]).find((c) => c.id === clientId) ||
      ((ds.clients || []) as Client[])[0] ||
      null;
    return {
      client,
      dependents: list<Dependent>('dependents'),
      cases: list<Case>('cases'),
      caseDocuments: list<CaseDocument>('caseDocuments'),
      deadlines: list<Deadline>('deadlines'),
      appointments: list<Appointment>('appointments'),
      viabilityAssessments: list<ViabilityAssessment>('viabilityAssessments'),
      budgets: list<Budget>('budgets'),
      financialRecords: list<FinancialRecord>('financialRecords'),
      generatedDocuments: list<GeneratedDocument>('generatedDocuments'),
      leads: ((ds.leads || []) as Lead[]),
    };
  }

  const cachedPortal = clientPortalMemoryCache.get(clientId);
  if (!options?.force && cachedPortal && Date.now() - cachedPortal.fetchedAtMs < PORTAL_DATA_CACHE_TTL_MS) {
    return cachedPortal.data;
  }

  if (!auth.currentUser) {
    return {
      client: null,
      dependents: [],
      cases: [],
      caseDocuments: [],
      deadlines: [],
      appointments: [],
      viabilityAssessments: [],
      budgets: [],
      financialRecords: [],
      generatedDocuments: [],
      leads: [],
    };
  }

  const byClient = async <T,>(col: string, maxDocs: number, extraWhere?: ReturnType<typeof where>): Promise<T[]> => {
    const constraints: Array<ReturnType<typeof where> | ReturnType<typeof limit>> = [
      where('clientId', '==', clientId),
    ];
    if (extraWhere) constraints.push(extraWhere);
    constraints.push(limit(maxDocs));
    const q = query(collection(db, col), ...constraints);
    try {
      const snap = await safeGetDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
    } catch (err) {
      if (shouldSuppressPermissionError(err, Boolean(auth.currentUser))) {
        return [] as T[];
      }
      if (isFirestorePermissionError(err) && auth.currentUser) {
        try {
          await recoverClientPortalSessionOnce();
          const retrySnap = await safeGetDocs(q);
          return retrySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
        } catch (retryErr) {
          console.warn(
            `[Portal] Falha ao consultar ${col} para clientId=${clientId} após sincronização:`,
            retryErr instanceof Error ? retryErr.message : String(retryErr),
          );
          return [] as T[];
        }
      }
      console.warn(`[Portal] Falha ao consultar ${col} para clientId=${clientId}:`, err instanceof Error ? err.message : String(err));
      return [] as T[];
    }
  };

  const clientSnap = await safeGetDoc(doc(db, 'clients', clientId)).catch(async (err) => {
    if (isFirestorePermissionError(err) && auth.currentUser) {
      await recoverClientPortalSessionOnce();
      return safeGetDoc(doc(db, 'clients', clientId)).catch(() => null);
    }
    console.warn(`[Portal] Falha ao ler clients/${clientId}:`, err instanceof Error ? err.message : String(err));
    return null;
  });
  const client = clientSnap?.exists() ? ({ id: clientSnap.id, ...(clientSnap.data() as Omit<Client, 'id'>) }) : null;

  const userEmail = (auth.currentUser?.email || client?.email || '').trim().toLowerCase();
  const fetchClientLeads = fetchSignedInUserDiagnosticLeads(userEmail);

  const [
    dependents,
    rawCases,
    caseDocuments,
    deadlines,
    appointments,
    rawAssessments,
    budgets,
    financialRecords,
    rawGeneratedDocuments,
    leads,
  ] = await Promise.all([
    byClient<Dependent>('dependents', 30),
    byClient<Case>('cases', 20),
    options?.skipCaseDocuments ? Promise.resolve([] as CaseDocument[]) : byClient<CaseDocument>('caseDocuments', 120),
    byClient<Deadline>('deadlines', 60),
    byClient<Appointment>('appointments', 40),
    byClient<ViabilityAssessment>('viabilityAssessments', 20, where('liberadoAoCliente', '==', true)),
    byClient<Budget>('budgets', 30, where('status', 'in', ['Enviado ao Cliente', 'Aprovado', 'Recusado', 'Parcialmente Faturado'])),
    byClient<FinancialRecord>('financialRecords', 60),
    byClient<GeneratedDocument>('generatedDocuments', 60, where('liberadoAoCliente', '==', true)),
    fetchClientLeads,
  ]);

  const docsCountByCase = new Map<string, number>();
  for (const d of caseDocuments) {
    docsCountByCase.set(d.caseId, (docsCountByCase.get(d.caseId) || 0) + 1);
  }

  const cases = [...rawCases].sort((a, b) => {
    const aDocs = docsCountByCase.get(a.id) || 0;
    const bDocs = docsCountByCase.get(b.id) || 0;
    if (aDocs > 0 && bDocs === 0) return -1;
    if (bDocs > 0 && aDocs === 0) return 1;
    return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
  });

  const viabilityAssessments = [...rawAssessments].sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || ''),
  );

  const generatedDocuments = [...rawGeneratedDocuments].sort((a, b) =>
    (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''),
  );

  const payload: ClientPortalPayload = {
    client,
    dependents,
    cases,
    caseDocuments,
    deadlines,
    appointments,
    viabilityAssessments,
    budgets,
    financialRecords,
    generatedDocuments,
    leads,
  };
  clientPortalMemoryCache.set(clientId, { fetchedAtMs: Date.now(), data: payload });
  return payload;
}

export async function fetchSignedInUserDiagnosticLeads(email?: string | null): Promise<Lead[]> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    return (getDevE2eDataset().leads || []) as Lead[];
  }
  // Consulta por e-mail em `leads` exige token com e-mail verificado para evitar acesso indevido a PII por terceiros
  if (auth.currentUser && auth.currentUser.emailVerified !== true) {
    return [];
  }
  const rawEmail = (email || auth.currentUser?.email || '').trim();
  const lowerEmail = rawEmail.toLowerCase();
  if (!lowerEmail) return [];

  const results = new Map<string, Lead>();
  const queries = [query(collection(db, 'leads'), where('email', '==', lowerEmail), limit(25))];
  if (rawEmail && rawEmail !== lowerEmail) {
    queries.push(query(collection(db, 'leads'), where('email', '==', rawEmail), limit(25)));
  }

  for (const q of queries) {
    try {
      const snap = await safeGetDocs(q);
      for (const d of snap.docs) {
        results.set(d.id, { id: d.id, ...(d.data() as Record<string, unknown>) } as Lead);
      }
    } catch {
      // ignore individual query errors
    }
  }

  return Array.from(results.values()).sort((a, b) =>
    (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''),
  );
}

export async function fetchSignedInClientRecord(
  uid: string,
  email?: string | null,
  knownClientId?: string | null,
): Promise<Client | null> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    const clients = (getDevE2eDataset().clients || []) as Client[];
    return (
      clients.find(
        (c) =>
          (knownClientId && c.id === knownClientId) ||
          (email && c.email?.toLowerCase() === email.toLowerCase()),
      ) ||
      clients[0] ||
      null
    );
  }
  const authEmail = (auth.currentUser?.email || '').trim();
  const rawEmail = (email || authEmail || '').trim();
  const lowerEmail = rawEmail.toLowerCase();
  const authLowerEmail = authEmail.toLowerCase();
  const found: Client[] = [];

  const addClient = (id: string, data: Omit<Client, 'id'>) => {
    if (!found.some((c) => c.id === id)) {
      found.push({ id, ...data });
    }
  };

  if (knownClientId) {
    try {
      const directSnap = await safeGetDoc(doc(db, 'clients', knownClientId));
      if (directSnap.exists()) {
        addClient(directSnap.id, directSnap.data() as Omit<Client, 'id'>);
        const directActive = found.find((c) => c.portalLiberado === true && !c.arquivado);
        if (directActive) {
          return directActive;
        }
      }
    } catch (err) {
      console.warn(`[Portal] Falha ao ler clients/${knownClientId}:`, err instanceof Error ? err.message : String(err));
    }
  }

  const tryQuery = async (label: string, q: ReturnType<typeof query>) => {
    try {
      const snap = await safeGetDocs(q);
      for (const d of snap.docs) {
        addClient(d.id, d.data() as Omit<Client, 'id'>);
      }
    } catch (err) {
      console.warn(`[Portal] Falha na consulta clients (${label}):`, err instanceof Error ? err.message : String(err));
    }
  };

  if (uid) {
    await tryQuery('userId', query(collection(db, 'clients'), where('userId', '==', uid), limit(10)));
    const uidActive = found.find((c) => c.portalLiberado === true && !c.arquivado);
    if (uidActive) return uidActive;
  }

  // Consulta por e-mail puro só ocorre quando o e-mail já foi verificado; contas sem Gmail não verificadas
  // acessam diretamente por `knownClientId` (users/{uid}.clientId) ou `clients.userId == uid` após vínculo do Admin.
  if (auth.currentUser?.emailVerified === true) {
    const emailCandidates = Array.from(
      new Set([authEmail, authLowerEmail, lowerEmail, rawEmail].filter(Boolean)),
    );
    for (const candidate of emailCandidates) {
      await tryQuery(`email=${candidate}`, query(collection(db, 'clients'), where('email', '==', candidate), limit(10)));
      if (found.some((c) => c.portalLiberado === true && !c.arquivado)) {
        break;
      }
    }
  }

  if (found.length === 0) return null;
  // Prioriza cliente ativo com portal liberado e não arquivado
  const activeUnlocked = found.find((c) => c.portalLiberado === true && !c.arquivado);
  if (activeUnlocked) return activeUnlocked;
  const nonArchived = found.find((c) => !c.arquivado);
  return nonArchived || found[0];
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
    reader.readAsDataURL(file);
  });
}

export async function convertRasterImageFileToWebp(
  file: File,
  maxDimension = 1600,
  quality = 0.84,
): Promise<File> {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  const isConvertible =
    ['image/jpeg', 'image/jpg', 'image/png'].includes(file.type.toLowerCase()) ||
    ['jpg', 'jpeg', 'png'].includes(ext);

  if (!isConvertible || typeof document === 'undefined' || typeof Image === 'undefined') {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Falha ao decodificar imagem para WebP.'));
      el.src = objectUrl;
    });

    const ratio = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * ratio));
    const height = Math.max(1, Math.round(img.height * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((result) => resolve(result), 'image/webp', quality),
    );
    if (!blob || blob.type !== 'image/webp') {
      return file;
    }

    const webpName = file.name.replace(/\.(jpe?g|png)$/i, '.webp');
    return new File([blob], webpName, {
      type: 'image/webp',
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function compressImageToDataUrl(file: File, maxDimension = 1280, quality = 0.8): Promise<string> {
  const originalUrl = await readFileAsDataUrl(file);
  if (typeof document === 'undefined' || typeof Image === 'undefined') return originalUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
      const width = Math.max(1, Math.round(img.width * ratio));
      const height = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(originalUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      let compressed = canvas.toDataURL('image/webp', quality);
      if (!compressed.startsWith('data:image/webp')) {
        compressed = canvas.toDataURL('image/jpeg', quality);
      }
      resolve(compressed.length < originalUrl.length || compressed.startsWith('data:image/webp') ? compressed : originalUrl);
    };
    img.onerror = () => resolve(originalUrl);
    img.src = originalUrl;
  });
}

export interface ServerUploadResult {
  url: string;
  filename: string;
  mobileUrl?: string;
  mimeType?: string;
  size?: number;
  width?: number;
  height?: number;
  convertedToWebp?: boolean;
}

export async function uploadFileToServer(
  file: File,
  options?: { preserveFormat?: boolean; persistInline?: boolean },
): Promise<ServerUploadResult> {
  const preserveFormat = Boolean(options?.preserveFormat);
  const persistInline = Boolean(options?.persistInline);
  const user = auth.currentUser;
  if (!user && !isDevE2eActive()) throw new Error('Faça login para enviar arquivos.');
  const allowed = [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/svg+xml',
    'image/x-icon',
    'image/vnd.microsoft.icon',
  ];
  const ext = file.name.toLowerCase().split('.').pop() || '';
  const allowedExt = ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'svg', 'ico'];
  if (!allowed.includes(file.type) && !allowedExt.includes(ext)) {
    throw new Error('Formato não permitido. Envie PDF, JPG, PNG, WEBP, SVG ou ICO.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('O arquivo excede o limite máximo de 10 MB.');
  }

  // Persistência direta em Firestore (Data URL) para documentos/fotos <= 620 KB:
  // evita perda em disco efêmero (Vercel /tmp ou reinício) e garante acesso imediato ao consultor.
  if (persistInline && file.size <= 620 * 1024) {
    const dataUrl = await readFileAsDataUrl(file);
    if (dataUrl.length <= 860_000) {
      const inferredMime =
        file.type ||
        (ext === 'pdf'
          ? 'application/pdf'
          : ext === 'png'
            ? 'image/png'
            : ext === 'webp'
              ? 'image/webp'
              : 'image/jpeg');
      return {
        url: dataUrl,
        filename: file.name,
        mimeType: inferredMime,
        size: file.size,
        convertedToWebp: false,
      };
    }
  }

  // 1. Tenta o endpoint /api/upload quando disponível (converte imagens automaticamente para WebP + 640w via sharp, exceto quando preserveFormat=true para fotos SERMIG JPG)
  if (user && !isDevE2eActive()) {
    try {
      const token = await user.getIdToken();
      const formData = new FormData();
      formData.append('file', file);
      const endpoint = preserveFormat ? '/api/upload?preserveFormat=1' : '/api/upload';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (resp.ok && contentType.includes('application/json')) {
        const data = (await resp.json()) as {
          url?: string;
          mobileUrl?: string;
          filename?: string;
          mimeType?: string;
          size?: number;
          width?: number;
          height?: number;
          convertedToWebp?: boolean;
          error?: string;
        };
        if (data.url) {
          return {
            url: data.url,
            mobileUrl: data.mobileUrl,
            filename: data.filename || file.name,
            mimeType: data.mimeType,
            size: data.size,
            width: data.width,
            height: data.height,
            convertedToWebp: data.convertedToWebp,
          };
        }
      }
    } catch {
      // Em hospedagem estática (Vercel Free), /api/upload não usa disco local — segue para fallback seguro
    }
  }

  // 2. Fallback compatível com Vercel Free (sem disco local): preserva JPG quando preserveFormat=true (Foto SERMIG), ou converte imagens comuns para WebP
  const isRasterImage =
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
  if (isRasterImage) {
    if (preserveFormat && (file.type === 'image/jpeg' || ext === 'jpg' || ext === 'jpeg')) {
      const dataUrl = await readFileAsDataUrl(file);
      if (dataUrl.length <= 680_000) {
        return {
          url: dataUrl,
          filename: file.name.endsWith('.jpg') || file.name.endsWith('.jpeg') ? file.name : `${file.name}.jpg`,
          mimeType: 'image/jpeg',
          size: file.size,
          convertedToWebp: false,
        };
      }
    }
    const webpName = file.name.replace(/\.(jpe?g|png)$/i, '.webp');
    const dataUrl = await compressImageToDataUrl(file);
    if (dataUrl.length > 650_000) {
      const smaller = await compressImageToDataUrl(file, 960, 0.64);
      if (smaller.length > 680_000) {
        throw new Error('A imagem ficou grande demais para armazenamento direto na hospedagem gratuita. Reduza a resolução ou envie em formato menor.');
      }
      return {
        url: smaller,
        filename: webpName,
        mimeType: smaller.startsWith('data:image/webp') ? 'image/webp' : file.type,
        size: Math.round((smaller.length * 3) / 4),
        convertedToWebp: smaller.startsWith('data:image/webp'),
      };
    }
    return {
      url: dataUrl,
      filename: webpName,
      mimeType: dataUrl.startsWith('data:image/webp') ? 'image/webp' : file.type,
      size: Math.round((dataUrl.length * 3) / 4),
      convertedToWebp: dataUrl.startsWith('data:image/webp'),
    };
  }

  if (file.size > 620 * 1024 && !isDevE2eActive()) {
    throw new Error(
      'No plano gratuito (Vercel/Firebase), PDFs enviados diretamente precisam ter até 620 KB. Comprima o PDF (ex.: iLovePDF) ou envie foto/imagem nítida do documento.',
    );
  }
  const dataUrl = await readFileAsDataUrl(file);
  return { url: dataUrl, filename: file.name, mimeType: file.type, size: file.size };
}

export async function fetchMediaAssetsStaff(): Promise<MediaAsset[]> {
  try {
    const snap = await safeGetDocs(query(collection(db, 'mediaAssets'), limit(120)));
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MediaAsset, 'id'>) }));
    return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return [];
  }
}

export async function saveMediaAssetAdmin(asset: MediaAsset, role: UserRole): Promise<void> {
  if (!isEffectiveAdmin(role)) throw new Error('Apenas administradores podem gerenciar a biblioteca de mídias.');
  const payload = normalizeCollectionWritePayload(
    'mediaAssets',
    asset.id,
    stripUndefined(asset as unknown as Record<string, unknown>),
  );
  await executeValidatedAdminWrite(`mediaAssets/${asset.id}`, OperationType.CREATE, async () => {
    await setDoc(doc(db, 'mediaAssets', asset.id), payload);
  });
  await registrarAuditoria('Criar', 'mediaAssets', asset.id, 'midia_importada', null, { nome: asset.nome, categoria: asset.categoria, tamanhoBytes: asset.tamanhoBytes }, 'admin');
}

export async function deleteMediaAssetAdmin(asset: MediaAsset, role: UserRole): Promise<void> {
  if (!isEffectiveAdmin(role)) throw new Error('Apenas administradores podem excluir mídias.');
  await executeValidatedAdminWrite(`mediaAssets/${asset.id}`, OperationType.DELETE, async () => {
    await deleteDoc(doc(db, 'mediaAssets', asset.id));
    if (asset.url.startsWith('/uploads/')) {
      const user = auth.currentUser;
      if (user) {
        const token = await user.getIdToken();
        const filename = asset.url.replace('/uploads/', '');
        await fetch(`/api/media/${encodeURIComponent(filename)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
    }
  });
  await registrarAuditoria('Excluir', 'mediaAssets', asset.id, 'midia_excluida', { nome: asset.nome, categoria: asset.categoria }, null, 'admin');
}

export interface CallAiOptions {
  onProgress?: (message: string, attempt?: number, maxAttempts?: number) => void;
  timeoutMs?: number;
  streamProgress?: boolean;
  /** Ignora leitura do cache local IndexedDB e força nova consulta à IA (atualiza o cache ao concluir) */
  bypassCache?: boolean;
  /** Desativa leitura e gravação no cache local para esta chamada específica */
  disableCache?: boolean;
  /** TTL customizado em milissegundos para esta entrada no IndexedDB */
  cacheTtlMs?: number;
  /** Permite chamar rotas públicas (ex.: /api/ai/diagnostico) mesmo sem login Google */
  allowPublic?: boolean;
}

export async function callAiEndpoint<T>(endpoint: string, body: unknown, options?: CallAiOptions): Promise<T> {
  const user = auth.currentUser;
  if (!user && !options?.allowPublic) {
    throw new Error('Faça login com sua conta Google para utilizar o apoio de IA.');
  }

  const userScope = user?.uid || 'public_anon';
  const useCache = options?.disableCache !== true;
  const cacheKey = useCache ? await computeAiCacheKey(endpoint, body, userScope) : '';

  if (useCache && !options?.bypassCache && cacheKey) {
    const cached = await getAiCachedResponse<T>(cacheKey);
    if (cached) {
      options?.onProgress?.('Resultado recuperado do cache local (sem custo de API)…', 1, 1);
      if (cached.data && typeof cached.data === 'object' && !Array.isArray(cached.data)) {
        return {
          ...(cached.data as Record<string, unknown>),
          fromCache: true,
          cachedAt: cached.savedAt,
          cacheExpiresAt: cached.expiresAt,
        } as T;
      }
      return cached.data;
    }
  }

  const clientTimeoutMs = Math.max(15000, Math.min(180000, options?.timeoutMs ?? 90000));
  const initialUseStream = options?.streamProgress === true && Boolean(options?.onProgress);
  const serializedBody = JSON.stringify(body);

  const executeAttempt = async (
    forceRefreshToken: boolean,
    useStream: boolean,
  ): Promise<
    | { ok: true; data: T; traceId?: string }
    | { ok: false; status: number; message: string; retryable: boolean; streamFailed?: boolean; traceId?: string }
  > => {
    let token: string | null = null;
    if (user) {
      try {
        token = await user.getIdToken(forceRefreshToken);
      } catch (tokenErr) {
        return {
          ok: false,
          status: 0,
          message: sanitizeClientAiError(tokenErr),
          retryable: true,
        };
      }
    }
    const controller = new AbortController();
    let timedOut = false;
    const timeoutHandle = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, clientTimeoutMs);

    try {
      let resp: Response;
      try {
        resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: useStream ? 'application/x-ndjson, application/json' : 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(useStream ? { 'x-ai-progress': '1' } : {}),
          },
          body: serializedBody,
          signal: controller.signal,
        });
      } catch (networkErr) {
        if (timedOut) {
          return {
            ok: false,
            status: 504,
            message: 'Tempo limite excedido ao aguardar resposta do servidor de IA. Tente novamente em instantes.',
            retryable: false,
          };
        }
        return {
          ok: false,
          status: 0,
          message: sanitizeClientAiError(networkErr),
          retryable: true,
        };
      }

      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('application/x-ndjson') && resp.body) {
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let finalResult: T | null = null;
        let streamError: string | null = null;
        let streamErrorStatus: number | null = null;

        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              try {
                const ev = JSON.parse(trimmed) as {
                  type?: string;
                  message?: string;
                  attempt?: number;
                  maxAttempts?: number;
                  statusCode?: number;
                  data?: T;
                  error?: string;
                };
                if (ev.type === 'progress' && ev.message) {
                  options?.onProgress?.(ev.message, ev.attempt, ev.maxAttempts);
                } else if (ev.type === 'result' && ev.data) {
                  finalResult = ev.data;
                } else if (ev.type === 'error') {
                  streamError = sanitizeClientAiError(ev.error || '');
                  streamErrorStatus = typeof ev.statusCode === 'number' ? ev.statusCode : 500;
                }
              } catch {
                // ignore partial line
              }
            }
          }
        } catch (readErr) {
          if (timedOut) {
            return {
              ok: false,
              status: 504,
              message: 'Tempo limite excedido ao aguardar resposta do servidor de IA. Tente novamente em instantes.',
              retryable: false,
            };
          }
          return {
            ok: false,
            status: resp.status || 502,
            message: sanitizeClientAiError(readErr),
            retryable: true,
            streamFailed: true,
          };
        }
        if (buffer.trim()) {
          try {
            const ev = JSON.parse(buffer.trim()) as { type?: string; statusCode?: number; data?: T; error?: string };
            if (ev.type === 'result' && ev.data) finalResult = ev.data;
            else if (ev.type === 'error') {
              streamError = sanitizeClientAiError(ev.error || '');
              streamErrorStatus = typeof ev.statusCode === 'number' ? ev.statusCode : 500;
            }
          } catch {
            // ignore
          }
        }

        if (streamError) {
          const effectiveStatus = streamErrorStatus || (resp.status >= 400 ? resp.status : 500);
          const isTransientStream = effectiveStatus >= 500 || effectiveStatus === 429 || effectiveStatus === 408;
          return {
            ok: false,
            status: effectiveStatus,
            message: streamError,
            retryable: isTransientStream,
            streamFailed: isTransientStream,
          };
        }
        if (finalResult) {
          return { ok: true, data: finalResult };
        }
        return {
          ok: false,
          status: resp.status || 502,
          message: 'Resposta incompleta do servidor de IA. Tente novamente em instantes.',
          retryable: true,
          streamFailed: true,
        };
      }

      let rawText = '';
      try {
        rawText = await resp.text();
        const trimmedRaw = rawText.trim();
        if (trimmedRaw.startsWith('<')) {
          return {
            ok: false,
            status: resp.status || 502,
            message: 'Falha temporária de comunicação com o servidor de IA. Tente novamente em instantes.',
            retryable: true,
          };
        }
        let data: (T & { error?: unknown }) | null = null;
        if (trimmedRaw) {
          try {
            data = JSON.parse(trimmedRaw) as T & { error?: unknown };
          } catch {
            // Proxy may have buffered an NDJSON payload while stripping Content-Type: application/x-ndjson
            const ndjsonLines = trimmedRaw.split('\n').map((l) => l.trim()).filter(Boolean);
            let recoveredData: (T & { error?: unknown }) | null = null;
            let recoveredErr: { message: string; status: number } | null = null;
            for (const line of ndjsonLines) {
              try {
                const ev = JSON.parse(line) as { type?: string; data?: T; error?: string; statusCode?: number };
                if (ev.type === 'result' && ev.data) {
                  recoveredData = ev.data as T & { error?: unknown };
                } else if (ev.type === 'error') {
                  recoveredErr = {
                    message: sanitizeClientAiError(ev.error || ''),
                    status: typeof ev.statusCode === 'number' ? ev.statusCode : 500,
                  };
                }
              } catch {
                // ignore non-json line
              }
            }
            if (recoveredData) {
              return { ok: true, data: recoveredData };
            }
            if (recoveredErr) {
              const isTransient = recoveredErr.status >= 500 || recoveredErr.status === 429 || recoveredErr.status === 408;
              return {
                ok: false,
                status: recoveredErr.status,
                message: recoveredErr.message,
                retryable: isTransient,
                streamFailed: true,
              };
            }
            data = null;
          }
        } else {
          data = {} as T & { error?: unknown };
        }
        const headerTraceId = resp.headers.get('x-ai-trace-id') || undefined;
        if (!resp.ok || !data) {
          const isTransientHttp =
            resp.status === 408 ||
            resp.status === 429 ||
            resp.status === 500 ||
            resp.status === 502 ||
            resp.status === 503 ||
            resp.status === 504 ||
            !data;
          const bodyTraceId =
            data && typeof data === 'object' && 'traceId' in data && typeof (data as { traceId?: unknown }).traceId === 'string'
              ? (data as { traceId: string }).traceId
              : headerTraceId;
          return {
            ok: false,
            status: resp.status || 502,
            traceId: bodyTraceId,
            message: sanitizeClientAiError(
              data?.error || (resp.status === 404 ? 'Rota de API não encontrada no servidor.' : trimmedRaw || String(resp.status)),
            ),
            retryable: isTransientHttp,
          };
        }
        return { ok: true, data, traceId: headerTraceId };
      } catch (err) {
        if (timedOut) {
          return {
            ok: false,
            status: 504,
            message: 'Tempo limite excedido ao aguardar resposta do servidor de IA. Tente novamente em instantes.',
            retryable: false,
          };
        }
        const isTransientHttp = resp.status >= 500 || !resp.ok;
        return {
          ok: false,
          status: resp.status || 502,
          message: sanitizeClientAiError(err instanceof Error ? err.message : rawText || String(resp.status)),
          retryable: isTransientHttp,
        };
      }
    } finally {
      clearTimeout(timeoutHandle);
    }
  };

  options?.onProgress?.('Consultando IA…', 1, 3);
  let useStreamNow = initialUseStream;
  let outcome = await executeAttempt(false, useStreamNow);

  // Se o token Firebase expirou ou houve pequena diferença de relógio, força renovação e tenta novamente
  if (!outcome.ok && outcome.status === 401 && user) {
    options?.onProgress?.('Renovando sessão e tentando novamente…', 2, 3);
    outcome = await executeAttempt(true, useStreamNow);
  }

  // Re-tentativa automática com backoff exponencial (até 2 tentativas extras) para falhas transitórias de rede/proxy/5xx/429
  const retryDelaysMs = [700, 1600];
  for (let retryIdx = 0; retryIdx < retryDelaysMs.length && !outcome.ok && outcome.retryable; retryIdx++) {
    // Se a leitura em streaming falhou por proxy/buffer, alterna para JSON padrão na próxima tentativa
    if (outcome.streamFailed) {
      useStreamNow = false;
    }
    const attemptNum = retryIdx + 2;
    const totalAttempts = retryDelaysMs.length + 1;
    options?.onProgress?.(
      `Reconectando ao servidor de IA (tentativa ${attemptNum} de ${totalAttempts})…`,
      attemptNum,
      totalAttempts,
    );
    await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[retryIdx]));
    outcome = await executeAttempt(false, useStreamNow);
    if (!outcome.ok && outcome.status === 401 && user) {
      options?.onProgress?.('Renovando sessão e tentando novamente…', attemptNum, totalAttempts);
      outcome = await executeAttempt(true, useStreamNow);
    }
  }

  if (outcome.ok) {
    const meta = outcome.data as unknown as {
      fallback?: boolean;
      origem?: string;
      modeloUsado?: string;
      traceId?: string;
    } | null;
    const isRulesFallback = Boolean(meta && (meta.fallback === true || meta.origem === 'regras'));
    const isBackupModel = Boolean(meta && meta.origem === 'reserva');
    const resolvedTraceId = meta?.traceId || outcome.traceId;
    reportAiClientOutcome({
      route: endpoint,
      state: isRulesFallback || isBackupModel ? 'fallback' : 'operational',
      reason: isRulesFallback ? 'fallback_rules' : isBackupModel ? 'backup_model_active' : 'primary_ok',
      model: meta?.modeloUsado,
      statusCode: 200,
      traceId: resolvedTraceId,
    });
    if (useCache && cacheKey && !isRulesFallback) {
      void setAiCachedResponse({
        key: cacheKey,
        endpoint,
        userScope,
        data: outcome.data,
        ttlMs: options?.cacheTtlMs,
      });
    }
    return outcome.data;
  }

  // Signal unavailable health state on network/server/rate-limit outages (skip pure client validation/permission errors)
  if (outcome.status === 0 || outcome.status === 429 || outcome.status >= 500) {
    reportAiClientOutcome({
      route: endpoint,
      state: 'unavailable',
      reason: outcome.message,
      statusCode: outcome.status,
      traceId: outcome.traceId,
    });
  }

  console.warn(
    `[AI] Falha em ${endpoint} após re-tentativas (status=${outcome.status}${outcome.traceId ? ` trace=${outcome.traceId}` : ''}): ${outcome.message}`,
  );
  throw new Error(outcome.message);
}

export async function linkGoogleUserToClientOrLead(
  user: UserProfile,
  options?: { force?: boolean; knownClient?: Client | null },
): Promise<UserProfile> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    return user;
  }
  if (user.role !== 'cliente' || user.status === 'inativo') {
    return user;
  }

  try {
    const userRef = doc(db, 'users', user.uid);
    const readUserSnap = () =>
      options?.force
        ? getDocFromServer(userRef).catch(() => safeGetDoc(userRef)).catch(() => null)
        : safeGetDoc(userRef).catch(() => null);
    const [persistedUserSnap, matchedClient] = await Promise.all([
      readUserSnap(),
      options?.knownClient
        ? Promise.resolve(options.knownClient)
        : fetchSignedInClientRecord(user.uid, user.email, user.clientId),
    ]);

    if (!matchedClient) {
      // Sem cadastro de cliente: permanece pendente (pode visualizar apenas diagnóstico gratuito básico)
      return user;
    }

    const persistedUserData = persistedUserSnap?.exists()
      ? (persistedUserSnap.data() as Partial<UserProfile>)
      : null;

    const now = new Date().toISOString();
    const syncEval = needsUserClientLinkSync({
      persistedUserClientId: persistedUserData?.clientId,
      persistedUserStatus: persistedUserData?.status,
      matchedClientId: matchedClient.id,
      matchedClientPortalLiberado: matchedClient.portalLiberado === true,
      matchedClientArquivado: matchedClient.arquivado,
      matchedClientUserId: matchedClient.userId,
      authUid: user.uid,
    });

    // 1. Vincula userId no documento do cliente se ainda estiver vazio
    if (syncEval.needsClientUserIdUpdate) {
      await updateDoc(doc(db, 'clients', matchedClient.id), {
        userId: user.uid,
        updatedAt: now,
      }).catch(() => undefined);
    }

    // 2. Sincroniza clientId e status em users/{uid} com payload completo e válido para isValidUser()
    const normalizedEmail = (auth.currentUser?.email || persistedUserData?.email || user.email || '').trim().toLowerCase();
    const safeNome = (
      (typeof persistedUserData?.nome === 'string' && persistedUserData.nome.trim()) ||
      (typeof user.nome === 'string' && user.nome.trim()) ||
      auth.currentUser?.displayName ||
      normalizedEmail.split('@')[0] ||
      'Cliente'
    ).slice(0, 200);
    const safeFoto = (
      (typeof persistedUserData?.fotoUrl === 'string' ? persistedUserData.fotoUrl : undefined) ??
      user.fotoUrl ??
      auth.currentUser?.photoURL ??
      ''
    ).slice(0, 1000);

    const userSyncPatch = sanitizeFirestoreData({
      uid: user.uid,
      nome: safeNome,
      email: normalizedEmail,
      fotoUrl: safeFoto,
      role: 'cliente' as const,
      status: syncEval.targetStatus,
      clientId: matchedClient.id,
      updatedAt: now,
    });

    const didWriteUserDoc = shouldWriteUserClientLinkDoc({
      hasPersistedUserDoc: Boolean(persistedUserData),
      needsUserDocUpdate: syncEval.needsUserDocUpdate,
    });

    if (didWriteUserDoc) {
      const writeUserLink = async () => {
        if (!persistedUserData) {
          await setDoc(userRef, {
            ...userSyncPatch,
            createdAt: now,
          });
        } else {
          await updateDoc(userRef, userSyncPatch);
        }
      };

      try {
        await writeUserLink();
      } catch (firstErr) {
        if (isFirestorePermissionError(firstErr) && auth.currentUser) {
          await auth.currentUser.getIdToken(true).catch(() => undefined);
          await writeUserLink();
        } else {
          throw firstErr;
        }
      }
    }

    return {
      ...user,
      nome: safeNome,
      email: normalizedEmail,
      fotoUrl: safeFoto,
      role: 'cliente',
      clientId: matchedClient.id,
      status: syncEval.targetStatus,
      updatedAt: didWriteUserDoc ? now : persistedUserData?.updatedAt || user.updatedAt,
    };
  } catch (err) {
    // Log técnico silencioso para nunca disparar toast em loop de "Acesso restrito" durante sincronização de fundo
    console.warn(
      `[Portal] Não foi possível sincronizar vínculo users/${user.uid}:`,
      err instanceof Error ? err.message : String(err),
    );
  }
  return user;
}

const inFlightClientPortalSyncByUid = new Map<string, Promise<UserProfile | null>>();
const lastClientPortalSyncAttemptByUid = new Map<string, { atMs: number; result: UserProfile | null }>();
const CLIENT_PORTAL_SYNC_COOLDOWN_MS = 15_000;

/**
 * Garante automaticamente que a conta cliente autenticada possua `users/{uid}.clientId` e `status: 'ativo'`
 * sincronizados no Firestore antes de repetir uma operação no Portal do Cliente.
 * Deduplica chamadas concorrentes e aplica cooldown curto por UID para evitar rajadas de escrita/sincronização.
 */
export async function ensureSignedInClientPortalSynced(options?: { force?: boolean }): Promise<UserProfile | null> {
  const fbUser = auth.currentUser;
  if (!fbUser) return null;

  const existing = inFlightClientPortalSyncByUid.get(fbUser.uid);
  if (existing) return existing;

  const cached = lastClientPortalSyncAttemptByUid.get(fbUser.uid);
  if (!options?.force && cached && Date.now() - cached.atMs < CLIENT_PORTAL_SYNC_COOLDOWN_MS) {
    return cached.result;
  }

  const run = (async (): Promise<UserProfile | null> => {
    try {
      const userRef = doc(db, 'users', fbUser.uid);
      const snap = await getDocFromServer(userRef).catch(() => safeGetDoc(userRef)).catch(() => null);
      const existingData = snap?.exists() ? (snap.data() as Partial<UserProfile>) : null;
      const rawRole = typeof existingData?.role === 'string' && existingData.role.trim()
        ? existingData.role.trim().toLowerCase()
        : 'cliente';
      if (rawRole !== 'cliente') return null;
      const baseProfile: UserProfile = {
        uid: fbUser.uid,
        nome: existingData?.nome || fbUser.displayName || (fbUser.email || 'Cliente').split('@')[0],
        email: (existingData?.email || fbUser.email || '').trim().toLowerCase(),
        fotoUrl: existingData?.fotoUrl ?? fbUser.photoURL ?? '',
        role: 'cliente',
        status:
          existingData?.status === 'ativo' || existingData?.status === 'pendente' || existingData?.status === 'inativo'
            ? existingData.status
            : 'pendente',
        clientId: existingData?.clientId,
        createdAt: existingData?.createdAt,
        updatedAt: existingData?.updatedAt,
      };
      const synced = await linkGoogleUserToClientOrLead(baseProfile, { force: true });
      lastClientPortalSyncAttemptByUid.set(fbUser.uid, { atMs: Date.now(), result: synced });
      return synced;
    } catch {
      return null;
    } finally {
      inFlightClientPortalSyncByUid.delete(fbUser.uid);
    }
  })();

  inFlightClientPortalSyncByUid.set(fbUser.uid, run);
  return run;
}

export async function syncOfficialLegalCatalog(
  role: UserRole,
): Promise<{ updatedSources: number; updatedVisas: number; updatedRequirements: number }> {
  if (role !== 'admin' && role !== 'consultor') {
    throw new Error('Somente administradores ou consultores podem sincronizar a Base Legal oficial.');
  }

  const [legSnap, visaSnap, reqSnap] = await Promise.all([
    safeGetDocs(query(collection(db, 'legalSources'), limit(150))),
    safeGetDocs(query(collection(db, 'visaCategories'), limit(100))),
    safeGetDocs(query(collection(db, 'visaRequirements'), limit(300))),
  ]);

  const currentSources = legSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LegalSource, 'id'>) }));
  const currentVisas = visaSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VisaCategory, 'id'>) }));
  const currentRequirements = reqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VisaRequirement, 'id'>) }));

  const { sourcesToUpsert, visasToUpsert, requirementsToUpsert } = buildOfficialLegalCatalogDiff(
    currentSources,
    currentVisas,
    SEED_LEGAL_SOURCES,
    SEED_VISA_CATEGORIES,
    currentRequirements,
    SEED_VISA_REQUIREMENTS,
  );

  const nowIso = new Date().toISOString();
  const todayIso = nowIso.slice(0, 10);

  await Promise.all([
    ...sourcesToUpsert.map((src) =>
      setDoc(doc(db, 'legalSources', src.id), stripUndefined({ ...src, updatedAt: nowIso }), { merge: true }),
    ),
    ...visasToUpsert.map((visa) =>
      setDoc(doc(db, 'visaCategories', visa.id), stripUndefined({ ...visa, updatedAt: nowIso }), { merge: true }),
    ),
    ...requirementsToUpsert.map((req) =>
      setDoc(doc(db, 'visaRequirements', req.id), stripUndefined({ ...req, updatedAt: nowIso }), { merge: true }),
    ),
  ]);

  if (
    role === 'admin' &&
    (sourcesToUpsert.length > 0 || visasToUpsert.length > 0 || requirementsToUpsert.length > 0)
  ) {
    try {
      const cfgRef = doc(db, 'config', 'empresa');
      const cfgSnap = await safeGetDoc(cfgRef);
      const currentCfg = cfgSnap.exists() ? (cfgSnap.data() as Partial<EmpresaConfig>) : DEFAULT_EMPRESA_CONFIG;
      await setDoc(
        cfgRef,
        validateEmpresaConfigPayload({
          ...currentCfg,
          ultimaRevisaoNormativa: todayIso,
        }),
      );
    } catch {
      // non-blocking metadata timestamp update
    }
  }

  await registrarAuditoria(
    'Sincronizar Base Legal Oficial SERMIG/BCN',
    'legalSources',
    'catalogo_sermig',
    'sincronizar_base_legal',
    {
      totalNormas: currentSources.length,
      totalVistos: currentVisas.length,
      totalRequisitos: currentRequirements.length,
    },
    {
      updatedSources: sourcesToUpsert.length,
      updatedVisas: visasToUpsert.length,
      updatedRequirements: requirementsToUpsert.length,
    },
    role,
  );

  return {
    updatedSources: sourcesToUpsert.length,
    updatedVisas: visasToUpsert.length,
    updatedRequirements: requirementsToUpsert.length,
  };
}

export async function cleanupServerUploadUrl(fileUrl?: string | null): Promise<void> {
  if (!fileUrl || !fileUrl.startsWith('/uploads/')) return;
  const filename = fileUrl.split('/').pop();
  if (!filename) return;
  try {
    const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : '';
    if (!idToken) return;
    await fetch(`/api/uploads/${encodeURIComponent(filename)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${idToken}` },
    });
  } catch {
    // Non-blocking on static Vercel Free hosting
  }
}

export async function deleteCaseDocumentAudited(
  docItem: CaseDocument,
  role: UserRole,
): Promise<void> {
  if (docItem.arquivoUrl) {
    await cleanupServerUploadUrl(docItem.arquivoUrl);
  }
  await deleteDocumentAudited(
    'caseDocuments',
    docItem.id,
    role,
    docItem,
  );
}

export async function updatePartnerProposalStatusAudited(
  prop: PartnerProposal,
  nextStatus: PartnerProposalStatus,
  role: UserRole,
  options?: {
    actorName?: string;
    motivoArquivamento?: string;
    partnerIdVinculado?: string;
  },
): Promise<PartnerProposal> {
  const prevStatus = normalizePartnerProposalStatus(prop.status);
  const nowIso = new Date().toISOString();
  const actorLabel = (
    options?.actorName ||
    auth.currentUser?.displayName ||
    auth.currentUser?.email ||
    role
  )
    .trim()
    .slice(0, 200);

  const updated: PartnerProposal = {
    ...normalizePartnerProposalRecord(prop),
    status: nextStatus,
    statusUpdatedAt: nowIso,
    statusUpdatedBy: actorLabel || undefined,
    updatedAt: nowIso,
    ...(options?.partnerIdVinculado !== undefined
      ? { partnerIdVinculado: options.partnerIdVinculado.slice(0, 128) }
      : {}),
    ...(nextStatus === 'Arquivado'
      ? {
          motivoArquivamento: (options?.motivoArquivamento ?? prop.motivoArquivamento ?? '')
            .trim()
            .slice(0, 500),
        }
      : { motivoArquivamento: '' }),
  };

  await saveDocumentAudited(
    'partnerProposals',
    prop.id,
    updated as unknown as Record<string, unknown>,
    false,
    role,
    'status_proposta',
    `${prevStatus} -> ${nextStatus}`,
  );
  return updated;
}

export async function rejectPartnerProposalAudited(
  prop: PartnerProposal,
  motivo: string,
  role: UserRole,
  actorName?: string,
): Promise<void> {
  await updatePartnerProposalStatusAudited(prop, 'Arquivado', role, {
    actorName,
    motivoArquivamento: motivo,
  });
}

export async function deletePartnerProposalAudited(
  prop: PartnerProposal,
  role: UserRole,
): Promise<void> {
  await deleteDocumentAudited(
    'partnerProposals',
    prop.id,
    role,
    prop,
  );
}

async function fetchLinkedProposalsForPartner(
  partnerId: string,
  knownProposals: PartnerProposal[] = [],
): Promise<Array<Pick<PartnerProposal, 'id' | 'partnerIdVinculado' | 'observacoesInternas'>>> {
  const merged = new Map<string, Pick<PartnerProposal, 'id' | 'partnerIdVinculado' | 'observacoesInternas'>>();
  for (const prop of knownProposals) {
    if (prop?.id && prop.partnerIdVinculado === partnerId) {
      merged.set(prop.id, prop);
    }
  }
  try {
    const snap = await safeGetDocs(
      query(collection(db, 'partnerProposals'), where('partnerIdVinculado', '==', partnerId), limit(30)),
    );
    for (const d of snap.docs) {
      const data = d.data() as Partial<PartnerProposal>;
      merged.set(d.id, {
        id: d.id,
        partnerIdVinculado: data.partnerIdVinculado,
        observacoesInternas: data.observacoesInternas,
      });
    }
  } catch {
    // fallback para a lista já carregada no painel caso a consulta falhe
  }
  return Array.from(merged.values());
}

async function cascadeUnlinkProposalsForPartner(
  partner: Pick<Partner, 'id' | 'nome'>,
  knownProposals: PartnerProposal[],
  nowIso: string,
): Promise<number> {
  const linked = await fetchLinkedProposalsForPartner(partner.id, knownProposals);
  const updates = buildLinkedProposalUnlinkPatches(linked, partner, nowIso);
  if (updates.length === 0) return 0;
  const batch = writeBatch(db);
  for (const item of updates) {
    batch.update(doc(db, 'partnerProposals', item.proposalId), item.patch);
  }
  await batch.commit();
  markWorkspaceCollectionsDirty(['partnerProposals']);
  return updates.length;
}

export async function deletePartnerAndPublicAudited(
  partner: Partner,
  role: UserRole,
  proposals: PartnerProposal[] = [],
): Promise<void> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    devE2eDeleteDocument('partners', partner.id);
    devE2eDeleteDocument('partnersPublic', partner.id);
    return;
  }
  const nowIso = new Date().toISOString();
  const linkedProposals = await fetchLinkedProposalsForPartner(partner.id, proposals);
  const cascadeUpdates = buildLinkedProposalUnlinkPatches(linkedProposals, partner, nowIso);

  const commitAtomicCascadeDelete = async () => {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'partners', partner.id));
    batch.delete(doc(db, 'partnersPublic', partner.id));
    for (const item of cascadeUpdates) {
      batch.update(doc(db, 'partnerProposals', item.proposalId), item.patch);
    }
    await batch.commit();
  };

  try {
    await commitAtomicCascadeDelete();
  } catch (err) {
    const currentUser = auth.currentUser;
    if (isFirestorePermissionError(err) && currentUser) {
      await currentUser.getIdToken(true);
      if (isPrimaryAdminEmail(currentUser.email)) {
        clearAdminVerificationCache();
        await verifyAndEnsureAdminAccess(currentUser, { force: true });
      }
      try {
        await commitAtomicCascadeDelete();
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.DELETE, `partners/${partner.id}`);
      }
    } else {
      handleFirestoreError(err, OperationType.DELETE, `partners/${partner.id}`);
    }
  }

  patchCachedWorkspacesDelete('partners', partner.id);
  if (cascadeUpdates.length > 0) {
    markWorkspaceCollectionsDirty(['partnerProposals']);
  }
  removePartnerFromOfflineSnapshot(partner.id);
  await registrarAuditoria(
    'Excluir',
    'partners',
    partner.id,
    'exclusao_cascata_parceiro',
    partner,
    { deleted: true, removedFromPublic: true, unlinkedProposals: cascadeUpdates.length },
    role,
  );
}

export async function fetchRuleEngineBundleWithSync(options?: { force?: boolean }): Promise<{
  empresa: EmpresaConfig;
  siteContent: SiteContent[];
  partnersPublic: PartnerPublic[];
  visaCategories: VisaCategory[];
  visaRequirements: VisaRequirement[];
  legalSources: LegalSource[];
  activeDiagnosticRules: DiagnosticRuleVersion;
  source: CatalogSyncSource;
  savedAt?: string;
  fromCloud: boolean;
}> {
  const cached = loadRuleEngineSnapshotSync();
  const hasReusableCloudCache =
    (cached.source === 'nuvem' || cached.source === 'cache_local') &&
    isCacheFresh(cached.savedAt, PUBLIC_CATALOG_CACHE_TTL_MS);

  // Serve directly from fresh 6h local snapshot or whenever Firestore quota cooldown is active (0 Firestore reads!)
  if (!options?.force && (isQuotaCooldownActive() || hasReusableCloudCache)) {
    return {
      ...cached,
      fromCloud: cached.source === 'nuvem',
    };
  }

  try {
    const [empresa, siteContent, partnersPublic, catalog, activeDiagnosticRules] =
      await Promise.all([
        fetchEmpresaConfig(),
        fetchSiteContentPublic(),
        fetchPartnersPublic(),
        fetchVisaCatalogPublic(),
        fetchActiveDiagnosticRules(),
      ]);

    const snapshot = {
      empresa,
      siteContent,
      partnersPublic,
      visaCategories: catalog.categories,
      visaRequirements: catalog.requirements,
      legalSources: catalog.legalSources,
      activeDiagnosticRules,
      source: 'nuvem' as const,
    };
    const savedAt = saveRuleEngineSnapshot(snapshot);
    return { ...snapshot, savedAt, fromCloud: true };
  } catch {
    const fallback = loadRuleEngineSnapshotSync();
    return { ...fallback, fromCloud: false };
  }
}

export async function syncPendingOfflineDiagnosticToFirestore(
  item: PendingOfflineDiagnostic,
): Promise<void> {
  const leadPayload = item.leadPayload as unknown as Omit<Lead, 'id' | 'createdAt'>;
  await submitDiagnosticLeadPublic(
    leadPayload,
    item.existingLeadId ? { existingLeadId: item.existingLeadId } : undefined,
  );
  if (item.sessionToken && item.sessionPayload) {
    await saveDiagnosticSession(
      item.sessionToken,
      item.sessionPayload as unknown as Omit<DiagnosticSession, 'id' | 'createdAt' | 'updatedAt'>,
      true,
    ).catch(() => undefined);
  }
}

export async function syncRuleEngineDecisionLogToFirestore(
  log: RuleEngineDecisionLog,
  role?: UserRole,
): Promise<void> {
  await registrarAuditoria(
    'Decisão Motor de Regras',
    'diagnosticSessions',
    log.sessionToken || log.id,
    'motor_regras_offline',
    undefined,
    {
      mode: log.mode,
      origin: log.origin,
      ruleVersion: log.ruleVersion,
      subcategoriaRecomendada: log.subcategoriaRecomendada,
      notaViabilidade: log.notaViabilidade,
      confianca: log.confianca,
    },
    role || 'cliente',
  );
}

export async function fetchPublicClientTestimonials(): Promise<ClientTestimonial[]> {
  if (isQuotaCooldownActive()) return [];
  try {
    const q = query(
      collection(db, 'clientTestimonials'),
      where('aprovado', '==', true),
      where('autorizado', '==', true),
      limit(60),
    );
    const snap = await safeGetDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ClientTestimonial, 'id'>) }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err instanceof Error ? err.message : String(err));
      return [];
    }
    handleFirestoreError(err, OperationType.LIST, 'clientTestimonials');
    return [];
  }
}

export async function submitClientTestimonialPublic(
  input: Omit<ClientTestimonial, 'id' | 'createdAt' | 'updatedAt' | 'aprovado'>,
): Promise<ClientTestimonial> {
  const id = makeId('dep');
  const now = new Date().toISOString();
  const safeVideoUrl =
    input.videoUrl && /^\/uploads\/testimonials\/[a-zA-Z0-9_\-\.]+$/.test(input.videoUrl)
      ? input.videoUrl.slice(0, 500)
      : '';

  const payload: ClientTestimonial = stripUndefined({
    id,
    nome: (input.nome || '').trim().slice(0, 140),
    cidadeOrigem: (input.cidadeOrigem || '').trim().slice(0, 120),
    cidadeDestino: (input.cidadeDestino || '').trim().slice(0, 120),
    tipoVisto: (input.tipoVisto || '').trim().slice(0, 120),
    categoriaParceiro: (input.categoriaParceiro || '').trim().slice(0, 100),
    depoimento: (input.depoimento || '').trim().slice(0, 1200),
    videoUrl: safeVideoUrl,
    videoMimeType: safeVideoUrl ? (input.videoMimeType || 'video/webm').slice(0, 60) : '',
    duracaoSegundos: safeVideoUrl
      ? Math.max(0, Math.min(45, Math.round(Number(input.duracaoSegundos || 0))))
      : 0,
    avaliacao: Math.max(1, Math.min(5, Math.round(Number(input.avaliacao || 5)))),
    autorizado: Boolean(input.autorizado),
    aprovado: true,
    honeypot: '',
    createdAt: now,
    updatedAt: now,
  });

  try {
    await setDoc(doc(db, 'clientTestimonials', id), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `clientTestimonials/${id}`);
    throw err;
  }
}



