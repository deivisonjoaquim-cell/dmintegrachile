import React, { useEffect, useState } from 'react';
import { resolveGa4MeasurementId, trackSpaPageView } from '../utils/analyticsTracker';

interface RouteAnalyticsTrackerProps {
  currentPath: string;
  pageTitle: string;
  measurementId?: string;
}

/**
 * Lightweight, privacy-respecting navigation metrics tracker mounted inside RouterView.
 *
 * - Uses the configured GA4 Measurement ID (G-7BBF8CDZMS by default, overridable via
 *   VITE_GA4_MEASUREMENT_ID or disabled with "off").
 * - Respects DNT / Global Privacy Control / local opt-out and strips PII query params.
 * - Tracks every SPA route transition and safe query change (e.g. ?tool=, ?macro=, ?secao=).
 */
export const RouteAnalyticsTracker: React.FC<RouteAnalyticsTrackerProps> = ({
  currentPath,
  pageTitle,
  measurementId,
}) => {
  const [navRevision, setNavRevision] = useState(0);

  const resolvedMeasurementId = resolveGa4MeasurementId(
    measurementId,
    import.meta.env.VITE_GA4_MEASUREMENT_ID as string | undefined,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleLocationChange = () => {
      setNavRevision((prev) => prev + 1);
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  useEffect(() => {
    if (!resolvedMeasurementId || typeof window === 'undefined') return;

    trackSpaPageView({
      measurementId: resolvedMeasurementId,
      path: currentPath,
      search: window.location.search,
      title: pageTitle,
    });
  }, [resolvedMeasurementId, currentPath, pageTitle, navRevision]);

  return null;
};
