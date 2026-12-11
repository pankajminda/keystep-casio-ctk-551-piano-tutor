import { useEffect } from 'react';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

/**
 * Keeps the Android phone screen awake while resting on the Casio CTK-551 music stand
 * during an active practice session.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;

    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;

    const requestLock = async () => {
      try {
        const nav = navigator as unknown as {
          wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
        };
        if (nav.wakeLock && !cancelled) {
          sentinel = await nav.wakeLock.request('screen');
        }
      } catch {
        // Silently ignore if unsupported or blocked in iframe
      }
    };

    void requestLock();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && active) {
        void requestLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [active]);
}
