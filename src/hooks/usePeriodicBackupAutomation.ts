import { useEffect, useRef } from 'react';
import {
  fetchBackupPolicyAdmin,
  runClientDataBackupNow,
} from '../services/clientBackupService';
import type { UserProfile } from '../types/domain';
import { isBackupDue } from '../utils/clientBackupEngine';

const CHECK_INTERVAL_MS = 60_000;

/**
 * Automated periodic Firestore backup watcher active during authenticated Admin sessions.
 * Checks `config/backupPolicy` on mount and every 60 seconds; whenever a scheduled backup
 * is due (`enabled === true && isBackupDue(policy, now)`), executes an atomic SHA-256
 * snapshot and updates `nextScheduledRunAt` with a concurrency lock to prevent duplicates.
 */
export function usePeriodicBackupAutomation(
  userProfile: UserProfile | null,
  onBackupCompleted?: (backupId: string) => void,
): void {
  const runningRef = useRef(false);
  const callbackRef = useRef(onBackupCompleted);
  callbackRef.current = onBackupCompleted;

  useEffect(() => {
    if (!userProfile || userProfile.role !== 'admin' || userProfile.status === 'inativo') {
      return;
    }

    let cancelled = false;

    const evaluateAndRun = async () => {
      if (cancelled || runningRef.current) return;
      runningRef.current = true;
      try {
        const policy = await fetchBackupPolicyAdmin();
        if (cancelled) return;
        if (isBackupDue(policy, new Date())) {
          const outcome = await runClientDataBackupNow({
            triggerType: 'scheduled_auto',
            actor: userProfile,
            policy,
            notes: `Backup automático periódico (${policy.frequency})`,
          });
          if (!cancelled) {
            callbackRef.current?.(outcome.manifest.id);
          }
        }
      } catch {
        // Errors are already logged/reported by handleFirestoreError inside clientBackupService
      } finally {
        runningRef.current = false;
      }
    };

    // Initial check shortly after admin workspace loads so UI stays snappy
    const initialTimer = window.setTimeout(() => {
      void evaluateAndRun();
    }, 4_000);

    const intervalId = window.setInterval(() => {
      void evaluateAndRun();
    }, CHECK_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [userProfile]);
}
