/**
 * Pure helpers for classifying, suppressing (post-logout/unauthenticated),
 * and coalescing 1-shot Firestore permission recovery across listeners and queries.
 */

export function isPermissionDeniedLike(err: unknown): boolean {
  if (!err) return false;
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    code.includes('permission-denied') ||
    msg.includes('permission-denied') ||
    msg.includes('missing or insufficient permissions') ||
    msg.includes('insufficient permissions')
  );
}

/**
 * Suppresses transient `permission-denied` bursts fired by mounted `onSnapshot`
 * listeners right as the user signs out (`auth.currentUser === null`).
 */
export function shouldSuppressPermissionError(
  err: unknown,
  hasActiveAuthUser: boolean,
): boolean {
  return isPermissionDeniedLike(err) && !hasActiveAuthUser;
}

/**
 * Determines whether a listener or query should perform a single automatic
 * token-refresh + client-portal-link sync retry before surfacing an error.
 */
export function shouldRetryPermissionError(params: {
  err: unknown;
  hasActiveAuthUser: boolean;
  alreadyRetried: boolean;
}): boolean {
  return (
    isPermissionDeniedLike(params.err) &&
    params.hasActiveAuthUser &&
    !params.alreadyRetried
  );
}

/**
 * Coalesces concurrent permission recovery runs into a single in-flight promise
 * so multiple simultaneous listeners/queries do not trigger duplicate Firestore reads/writes.
 */
export function createDeduplicatedRecoveryRunner(
  run: () => Promise<boolean>,
): () => Promise<boolean> {
  let inFlight: Promise<boolean> | null = null;
  return () => {
    if (inFlight) return inFlight;
    inFlight = run()
      .catch(() => false)
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  };
}
