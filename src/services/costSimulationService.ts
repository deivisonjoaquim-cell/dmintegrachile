import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  isQuotaCooldownActive,
  isQuotaExceededError,
  markQuotaExceeded,
  safeGetDocs,
} from '../utils/firestoreQuotaGuard';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  shouldRetryPermissionError,
  shouldSuppressPermissionError,
} from '../utils/firestorePermissionRecovery';
import type {
  ChileCityId,
  ClientCostSimulation,
  EducationTierId,
  HealthPlanId,
  HousingProfileId,
  LifestyleTierId,
  MobilityModeId,
  SeasonModeId,
  UserRole,
} from '../types/domain';
import { registrarAuditoria } from '../utils/audit';
import {
  clampAdults,
  clampDependents,
  sanitizePositiveRate,
  sortCostSimulationsNewestFirst,
} from '../utils/chileCostOfLiving';
import {
  devE2eDeleteDocument,
  devE2eSaveDocument,
  getDevE2eDataset,
  isDevE2eActive,
  subscribeDevE2eChanges,
} from '../utils/devE2eBridge';
import { sanitizeFirestoreData } from '../utils/firestoreUtils';
import { makeId } from './firestoreService';

export interface SaveCostSimulationInput {
  id?: string;
  clientId?: string;
  title: string;
  cityId: ChileCityId;
  compareCityId?: ChileCityId;
  housingProfile: HousingProfileId;
  lifestyleTier: LifestyleTierId;
  healthPlan?: HealthPlanId;
  mobilityMode?: MobilityModeId;
  educationTier?: EducationTierId;
  seasonMode?: SeasonModeId;
  adults: number;
  dependentsCount: number;
  exchangeRateBrlClp: number;
  monthlyIncomeBrl?: number;
  monthlyClpTotal: number;
  monthlyBrlTotal: number;
  compareMonthlyClpTotal?: number;
  arrivalReserveClp: number;
  arrivalReserveBrl: number;
  diagnosticBased: boolean;
  diagnosticGoal?: string;
  notes?: string;
  createdAt?: string;
}

function getCostSimulationsPath(uid: string): string {
  return `users/${uid}/costSimulations`;
}

export async function listUserCostSimulations(uid: string): Promise<ClientCostSimulation[]> {
  if (!uid) return [];
  if (isDevE2eActive()) {
    const raw = (getDevE2eDataset().costSimulations || []) as ClientCostSimulation[];
    return sortCostSimulationsNewestFirst(raw.filter((s) => s.ownerUid === uid));
  }
  const colPath = getCostSimulationsPath(uid);
  try {
    const q = query(collection(db, 'users', uid, 'costSimulations'), where('ownerUid', '==', uid), limit(30));
    const snap = await safeGetDocs(q);
    const items = snap.docs.map((d) => ({
      ...(d.data() as ClientCostSimulation),
      id: d.id,
    }));
    return sortCostSimulationsNewestFirst(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export function subscribeUserCostSimulations(
  uid: string,
  onData: (items: ClientCostSimulation[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!uid) {
    onData([]);
    return () => undefined;
  }
  if (isDevE2eActive()) {
    const emit = () => {
      const raw = (getDevE2eDataset().costSimulations || []) as ClientCostSimulation[];
      onData(sortCostSimulationsNewestFirst(raw.filter((s) => s.ownerUid === uid)));
    };
    emit();
    return subscribeDevE2eChanges(emit);
  }
  if (!auth.currentUser || isQuotaCooldownActive()) {
    return () => undefined;
  }
  const colPath = getCostSimulationsPath(uid);
  let disposed = false;
  let retried = false;
  let activeUnsub: Unsubscribe | null = null;

  const attach = () => {
    if (disposed || !auth.currentUser || isQuotaCooldownActive()) return;
    const q = query(collection(db, 'users', uid, 'costSimulations'), where('ownerUid', '==', uid), limit(30));
    activeUnsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => ({
          ...(d.data() as ClientCostSimulation),
          id: d.id,
        }));
        onData(sortCostSimulationsNewestFirst(items));
      },
      (error) => {
        if (isQuotaExceededError(error)) {
          markQuotaExceeded(error instanceof Error ? error.message : String(error));
          if (onError) onError(error);
          return;
        }
        if (shouldSuppressPermissionError(error, Boolean(auth.currentUser))) {
          return;
        }
        if (
          !disposed &&
          shouldRetryPermissionError({
            err: error,
            hasActiveAuthUser: Boolean(auth.currentUser),
            alreadyRetried: retried,
          })
        ) {
          retried = true;
          activeUnsub?.();
          activeUnsub = null;
          void auth.currentUser?.getIdToken(true).catch(() => undefined).finally(() => {
            if (!disposed) attach();
          });
          return;
        }
        console.warn(
          `[Portal] Falha na assinatura de ${colPath}:`,
          error instanceof Error ? error.message : String(error),
        );
        if (onError) onError(error);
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

export async function saveUserCostSimulation(
  uid: string,
  input: SaveCostSimulationInput,
  actorRole: UserRole = 'cliente',
): Promise<ClientCostSimulation> {
  const cleanTitle = input.title.trim().slice(0, 140);
  if (cleanTitle.length < 2) {
    throw new Error('Informe um título com pelo menos 2 caracteres para salvar a simulação.');
  }
  const nowIso = new Date().toISOString();
  const simulationId = input.id && /^[a-zA-Z0-9_-]{1,128}$/.test(input.id) ? input.id : makeId('costsim');

  const payload: ClientCostSimulation = sanitizeFirestoreData({
    id: simulationId,
    ownerUid: uid,
    clientId: input.clientId?.trim() || undefined,
    title: cleanTitle,
    cityId: input.cityId,
    compareCityId: input.compareCityId && input.compareCityId !== input.cityId ? input.compareCityId : undefined,
    housingProfile: input.housingProfile,
    lifestyleTier: input.lifestyleTier,
    healthPlan: input.healthPlan,
    mobilityMode: input.mobilityMode,
    educationTier: input.educationTier,
    seasonMode: input.seasonMode,
    adults: clampAdults(input.adults),
    dependentsCount: clampDependents(input.dependentsCount),
    exchangeRateBrlClp: sanitizePositiveRate(input.exchangeRateBrlClp),
    monthlyIncomeBrl:
      typeof input.monthlyIncomeBrl === 'number' && Number.isFinite(input.monthlyIncomeBrl) && input.monthlyIncomeBrl > 0
        ? Math.min(10000000, Math.round(input.monthlyIncomeBrl * 100) / 100)
        : undefined,
    monthlyClpTotal: Math.max(0, Math.min(50000000, Math.round(input.monthlyClpTotal))),
    monthlyBrlTotal: Math.max(0, Math.min(2000000, Math.round(input.monthlyBrlTotal * 100) / 100)),
    compareMonthlyClpTotal:
      typeof input.compareMonthlyClpTotal === 'number' &&
      Number.isFinite(input.compareMonthlyClpTotal) &&
      input.compareMonthlyClpTotal >= 0
        ? Math.min(50000000, Math.round(input.compareMonthlyClpTotal))
        : undefined,
    arrivalReserveClp: Math.max(0, Math.min(300000000, Math.round(input.arrivalReserveClp))),
    arrivalReserveBrl: Math.max(0, Math.min(10000000, Math.round(input.arrivalReserveBrl * 100) / 100)),
    diagnosticBased: Boolean(input.diagnosticBased),
    diagnosticGoal: input.diagnosticGoal?.trim().slice(0, 160) || undefined,
    notes: input.notes?.trim().slice(0, 500) || undefined,
    createdAt: input.createdAt || nowIso,
    updatedAt: nowIso,
  });

  if (isDevE2eActive()) {
    devE2eSaveDocument('costSimulations', simulationId, payload as unknown as Record<string, unknown>, !input.id);
    return payload;
  }

  const docPath = `${getCostSimulationsPath(uid)}/${simulationId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'costSimulations', simulationId), payload);
  } catch (error) {
    handleFirestoreError(error, input.id ? OperationType.UPDATE : OperationType.CREATE, docPath);
  }

  await registrarAuditoria(
    input.id ? 'ATUALIZAR_SIMULACAO_CUSTOS_CHILE' : 'SALVAR_SIMULACAO_CUSTOS_CHILE',
    'userCostSimulations',
    simulationId,
    input.cityId,
    undefined,
    `${cleanTitle} (${payload.cityId})`,
    actorRole,
  );

  return payload;
}

export async function deleteUserCostSimulation(
  uid: string,
  simulationId: string,
  title?: string,
  actorRole: UserRole = 'cliente',
): Promise<void> {
  if (isDevE2eActive()) {
    devE2eDeleteDocument('costSimulations', simulationId);
    return;
  }

  const docPath = `${getCostSimulationsPath(uid)}/${simulationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'costSimulations', simulationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }

  await registrarAuditoria(
    'EXCLUIR_SIMULACAO_CUSTOS_CHILE',
    'userCostSimulations',
    simulationId,
    title || simulationId,
    title,
    undefined,
    actorRole,
  );
}
