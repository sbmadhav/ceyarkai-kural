import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const INSTALLED_STORAGE_KEY = 'kural_pwa_installed';

const DISPLAY_MODE_QUERIES = [
  '(display-mode: standalone)',
  '(display-mode: minimal-ui)',
  '(display-mode: fullscreen)',
  '(display-mode: window-controls-overlay)',
] as const;

function detectInstalledMode(): boolean {
  if (typeof window === 'undefined') return false;
  const anyDisplayMode = DISPLAY_MODE_QUERIES.some((q) =>
    Boolean(window.matchMedia?.(q)?.matches)
  );
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  const androidAppReferrer =
    typeof document !== 'undefined' && document.referrer.startsWith('android-app://');
  let storedInstalled = false;
  try {
    storedInstalled = localStorage.getItem(INSTALLED_STORAGE_KEY) === '1';
  } catch {
    // ignore storage errors
  }
  return Boolean(anyDisplayMode || iosStandalone || androidAppReferrer || storedInstalled);
}

function detectIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(detectInstalledMode);
  const [isIos] = useState<boolean>(detectIos);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);

  useEffect(() => {
    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      try {
        localStorage.removeItem(INSTALLED_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      setIsInstalled(false);
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      try {
        localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
      } catch {
        // ignore storage errors
      }
      setIsInstalled(true);
      setDeferredPrompt(null);
      setHelpOpen(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    const mediaQueries = DISPLAY_MODE_QUERIES.map((q) => window.matchMedia?.(q)).filter(
      (mq): mq is MediaQueryList => Boolean(mq)
    );
    const onMqChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) {
        setIsInstalled(true);
        setHelpOpen(false);
      }
    };
    mediaQueries.forEach((mq) => mq.addEventListener?.('change', onMqChange));

    // Check installed related apps on Android Chrome when supported
    const navWithRelated = navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<unknown[]>;
    };
    if (typeof navWithRelated.getInstalledRelatedApps === 'function') {
      navWithRelated
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            try {
              localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
            } catch {
              // ignore storage errors
            }
            setIsInstalled(true);
            setHelpOpen(false);
          }
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      mediaQueries.forEach((mq) => mq.removeEventListener?.('change', onMqChange));
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      try {
        await deferredPrompt.userChoice;
      } catch {
        // ignore userChoice errors
      }
      setDeferredPrompt(null);
      return;
    }
    setHelpOpen(true);
  }, [deferredPrompt]);

  const closeHelp = useCallback(() => {
    setHelpOpen(false);
  }, []);

  const canPromptInstall = Boolean(deferredPrompt);
  const showInstallButton = !isInstalled && (canPromptInstall || isIos);

  return {
    isInstalled,
    isIos,
    canPromptInstall,
    canNativePrompt: canPromptInstall,
    showInstallButton,
    helpOpen,
    closeHelp,
    triggerInstall,
  };
}
