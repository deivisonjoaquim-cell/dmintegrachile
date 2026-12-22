import { auth } from '../../firebase';
import type { UserRole } from '../../types/domain';
import { sanitizeFirestoreData } from '../../utils/firestoreUtils';
import { isPrimaryAdminEmail } from '../adminSecurityService';

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function stripUndefined<T>(val: T): T {
  return sanitizeFirestoreData(val);
}

export function isEffectiveAdmin(role?: UserRole): boolean {
  return role === 'admin' || isPrimaryAdminEmail(auth.currentUser?.email);
}
