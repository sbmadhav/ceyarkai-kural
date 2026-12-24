import { useEffect, useRef } from 'react';

/**
 * Keeps the device screen awake via the Screen Wake Lock API while `active` is true
 * (e.g., while audio is playing), and immediately releases the lock on pause, end, or unmount.
 */
export function useWakeLock(active: boolean): void {
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (typeof navigator === 'undefined' || typeof document === 'undefined') return;
    const wakeLockApi = navigator.wakeLock;
    if (!wakeLockApi || typeof wakeLockApi.request !== 'function') return;

    let cancelled = false;

    const releaseLock = () => {
      const current = sentinelRef.current;
      sentinelRef.current = null;
      if (current && !current.released) {
        current.release().catch(() => {});
      }
    };

    const requestLock = async () => {
      if (cancelled || !active || document.visibilityState !== 'visible') return;
      if (sentinelRef.current && !sentinelRef.current.released) return;
      try {
        const sentinel = await wakeLockApi.request('screen');
        if (cancelled) {
          sentinel.release().catch(() => {});
          return;
        }
        const onRelease = () => {
          sentinel.removeEventListener('release', onRelease);
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null;
          }
        };
        sentinel.addEventListener('release', onRelease);
        sentinelRef.current = sentinel;
      } catch {
        // Silently ignore NotAllowedError / battery-saver rejections
      }
    };

    if (active) {
      void requestLock();
    } else {
      releaseLock();
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && active) {
        void requestLock();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      releaseLock();
    };
  }, [active]);
}
