import {
  collection,
  deleteDoc,
  doc,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import type { ClientTestimonial, UserRole } from '../../types/domain';
import { buildClientTestimonialPayload } from '../../utils/clientTestimonials';
import {
  isQuotaCooldownActive,
  isQuotaExceededError,
  markQuotaExceeded,
  safeGetDocs,
} from '../../utils/firestoreQuotaGuard';
import { makeId } from './core';

const TESTIMONIALS_COLLECTION = 'clientTestimonials';

/**
 * Fetches only approved and explicitly authorized testimonials (matches public Firestore rule).
 */
export async function fetchPublicClientTestimonials(): Promise<ClientTestimonial[]> {
  if (isQuotaCooldownActive()) return [];
  try {
    const q = query(
      collection(db, TESTIMONIALS_COLLECTION),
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
    handleFirestoreError(err, OperationType.LIST, TESTIMONIALS_COLLECTION);
    return [];
  }
}

/**
 * Lists all testimonials (pending + approved) for staff moderation in the Admin panel.
 */
export async function fetchAllClientTestimonialsStaff(): Promise<ClientTestimonial[]> {
  if (isQuotaCooldownActive()) return [];
  try {
    const q = query(collection(db, TESTIMONIALS_COLLECTION), limit(150));
    const snap = await safeGetDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ClientTestimonial, 'id'>) }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err instanceof Error ? err.message : String(err));
      return [];
    }
    handleFirestoreError(err, OperationType.LIST, TESTIMONIALS_COLLECTION);
    return [];
  }
}

/**
 * Submits a client opt-in testimonial. Always sets `aprovado: false` for non-staff callers
 * to satisfy Firestore security rules (`incoming().aprovado == false`).
 */
export async function submitClientTestimonialPublic(
  input: Omit<ClientTestimonial, 'id' | 'createdAt' | 'updatedAt' | 'aprovado'>,
): Promise<ClientTestimonial> {
  const id = makeId('dep');
  const payload = buildClientTestimonialPayload({
    ...input,
    id,
    allowStaffPreApproval: false,
    aprovado: false,
  });

  try {
    await setDoc(doc(db, TESTIMONIALS_COLLECTION, id), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${TESTIMONIALS_COLLECTION}/${id}`);
    throw err;
  }
}

/**
 * Admin/consultor toggle to approve (publish) or hide an existing client testimonial.
 * Preserves immutable fields (`id`, `createdAt`) required by firestore.rules.
 */
export async function setClientTestimonialApprovalAudited(
  testimonialId: string,
  aprovado: boolean,
  role?: UserRole,
): Promise<void> {
  if (role !== 'admin' && role !== 'consultor') {
    throw new Error('Permissão insuficiente para moderar depoimentos.');
  }
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, TESTIMONIALS_COLLECTION, testimonialId), {
      aprovado: Boolean(aprovado),
      updatedAt: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${TESTIMONIALS_COLLECTION}/${testimonialId}`);
    throw err;
  }
}

/**
 * Admin/consultor delete for rejected or outdated client testimonials.
 */
export async function deleteClientTestimonialAudited(
  testimonialId: string,
  role?: UserRole,
): Promise<void> {
  if (role !== 'admin' && role !== 'consultor') {
    throw new Error('Permissão insuficiente para excluir depoimentos.');
  }
  try {
    await deleteDoc(doc(db, TESTIMONIALS_COLLECTION, testimonialId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${TESTIMONIALS_COLLECTION}/${testimonialId}`);
    throw err;
  }
}
