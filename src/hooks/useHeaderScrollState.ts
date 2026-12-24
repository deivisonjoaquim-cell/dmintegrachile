import { useEffect, useMemo, useRef, useState } from 'react';
import { computeScrollProgress } from '../utils/homeHeroHelpers';
import {
  computeHeaderScrollMetrics,
  type HeaderScrollMetrics,
} from '../utils/headerScrollHelpers';

export interface UseHeaderScrollStateOptions {
  /** Optional inner scrollable element (e.g., dashboard main column). */
  scrollTargetRef?: React.RefObject<HTMLElement | null>;
  /** Optional key (e.g., current route path) to resync scroll metrics on navigation. */
  resetKey?: string;
}

export interface HeaderScrollState {
  scrollY: number;
  scrollProgress: number;
  metrics: HeaderScrollMetrics;
}

/**
 * Tracks scroll depth with requestAnimationFrame throttling and passive listeners
 * to drive smooth dynamic header transparency, blur, compaction, and progress indicators.
 */
export function useHeaderScrollState(
  options?: UseHeaderScrollStateOptions,
): HeaderScrollState {
  const scrollTargetRef = options?.scrollTargetRef;
  const resetKey = options?.resetKey;

  const [state, setState] = useState<{ scrollY: number; scrollProgress: number }>({
    scrollY: 0,
    scrollProgress: 0,
  });
  const lastRef = useRef<{ scrollY: number; scrollProgress: number }>({
    scrollY: 0,
    scrollProgress: 0,
  });

  useEffect(() => {
    let rafId = 0;

    const readScroll = () => {
      const target = scrollTargetRef?.current;
      // On desktop dashboards the inner column scrolls; on mobile window scrolls.
      if (target && target.scrollHeight > target.clientHeight + 4 && target.scrollTop > 0) {
        return {
          y: target.scrollTop,
          scrollHeight: target.scrollHeight,
          viewportHeight: target.clientHeight,
        };
      }
      const winY = typeof window !== 'undefined' ? window.scrollY || 0 : 0;
      const docEl = typeof document !== 'undefined' ? document.documentElement : null;
      return {
        y: winY,
        scrollHeight: docEl?.scrollHeight || 0,
        viewportHeight: typeof window !== 'undefined' ? window.innerHeight || 0 : 0,
      };
    };

    const sync = () => {
      rafId = 0;
      const { y, scrollHeight, viewportHeight } = readScroll();
      const nextProgress = computeScrollProgress(y, scrollHeight, viewportHeight);
      const prev = lastRef.current;

      // Skip redundant updates when deep below the transition band and progress barely moved.
      const insideTransitionBand = y <= 220 || prev.scrollY <= 220;
      const yChanged = insideTransitionBand ? Math.abs(y - prev.scrollY) >= 1 : Math.abs(y - prev.scrollY) >= 12;
      const progressChanged = Math.abs(nextProgress - prev.scrollProgress) >= 0.002;
      const crossedZero = (y === 0) !== (prev.scrollY === 0);

      if (yChanged || progressChanged || crossedZero) {
        lastRef.current = { scrollY: y, scrollProgress: nextProgress };
        setState({ scrollY: y, scrollProgress: nextProgress });
      }
    };

    const scheduleSync = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(sync);
      }
    };

    const onAnyScroll = (event: Event) => {
      const target = scrollTargetRef?.current;
      if (
        !event.target ||
        event.target === window ||
        event.target === document ||
        (target && event.target === target)
      ) {
        scheduleSync();
      }
    };

    sync();

    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync, { passive: true });
    if (scrollTargetRef) {
      document.addEventListener('scroll', onAnyScroll, { passive: true, capture: true });
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
      if (scrollTargetRef) {
        document.removeEventListener('scroll', onAnyScroll, { capture: true });
      }
    };
  }, [scrollTargetRef, resetKey]);

  const metrics = useMemo(
    () => computeHeaderScrollMetrics(state.scrollY),
    [state.scrollY],
  );

  return {
    scrollY: state.scrollY,
    scrollProgress: state.scrollProgress,
    metrics,
  };
}
