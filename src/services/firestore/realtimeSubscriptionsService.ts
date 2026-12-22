import { collection, limit, onSnapshot, query, where } from "firebase/firestore";
import { auth, db, OperationType } from "../../firebase";
import type {
  Budget,
  CaseDocument,
  FinancialRecord,
  GeneratedDocument,
  Partner,
  PartnerProposal,
  PartnerPublic,
  ViabilityAssessment,
} from "../../types/domain";
import {
  getDevE2eDataset,
  isDevE2eActive,
  subscribeDevE2eChanges,
} from "../../utils/devE2eBridge";
import {
  createDeduplicatedRecoveryRunner,
  shouldRetryPermissionError,
  shouldSuppressPermissionError,
} from "../../utils/firestorePermissionRecovery";
import {
  isQuotaCooldownActive,
  isQuotaExceededError,
  markQuotaExceeded,
} from "../../utils/firestoreQuotaGuard";
import { normalizePartnerProposalRecord } from "../../utils/partnerAdminMetrics";
import {
  filterActivePartners,
  resolvePublicPartnersFromCloud,
} from "../../utils/partnerCatalogSync";
import {
  clearAdminVerificationCache,
  isPrimaryAdminEmail,
  verifyAndEnsureAdminAccess,
} from "../adminSecurityService";
import { reportAppError } from "../errorService";

interface RealtimeServiceHooks {
  ensureClientPortalSynced?: (options?: { force?: boolean }) => Promise<unknown>;
  onCaseDocumentsSynced?: (caseId: string, items: CaseDocument[]) => void;
}

const realtimeHooks: RealtimeServiceHooks = {};

export function configureRealtimeServiceHooks(hooks: RealtimeServiceHooks): void {
  Object.assign(realtimeHooks, hooks);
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

export const recoverClientPortalSessionOnce = createDeduplicatedRecoveryRunner(async () => {
  const currentUser = auth.currentUser;
  if (!currentUser) return false;
  await currentUser.getIdToken(true).catch(() => undefined);
  await realtimeHooks.ensureClientPortalSynced?.({ force: true });
  return Boolean(auth.currentUser);
});

export const recoverStaffSessionOnce = createDeduplicatedRecoveryRunner(async () => {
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
      realtimeHooks.onCaseDocumentsSynced?.(caseId, items);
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
