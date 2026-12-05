import type { UserProfile } from '../types/domain';

/**
 * Automatic periodic backups are permanently disabled (manual-only mode)
 * to eliminate background Firestore read/write quota consumption.
 */
export function usePeriodicBackupAutomation(
  _userProfile: UserProfile | null,
  _onBackupCompleted?: (backupId: string) => void,
): void {
  // No-op: backups are strictly manual via PainelBackupsAutomation.
}
