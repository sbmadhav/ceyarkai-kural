import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Download, Globe, Sun } from 'lucide-react';
import type { AgeMode, ChapterData, KuralItem, PwaManifest } from './types';
import {
  AgalLampIcon,
  KalvettuShareIcon,
  KolamExploreIcon,
  LotusSavedIcon,
  OlaiFeedIcon,
  YaazhListenIcon,
} from './components/KalvettuIcons';
import { SplashScreen } from './components/SplashScreen';
import { LanguageSplash } from './components/LanguageSplash';
import { ReelsFeedView, type AudioStatus } from './components/ReelsFeedView';
import { LanguageSheet } from './components/LanguageSheet';
import { GrownUpsSheet } from './components/GrownUpsSheet';
import { LibraryDrawer } from './components/LibraryDrawer';
import { ListenView } from './components/ListenView';
import { MakeView } from './components/MakeView';
import { SavedView } from './components/SavedView';
import { InstallAppSheet } from './components/InstallAppSheet';
import { VoiceModeToggle } from './components/VoiceModeToggle';
import { getDailyKuralId } from './utils/dailyKural';
import { getAdjacentKuralNum } from './data/starterTopics';
import { cleanDisplayTitle, getCssToken, getReelStrings, getUiStrings } from './utils/i18n';
import { usePwaInstall } from './utils/usePwaInstall';
import { useWakeLock } from './utils/useWakeLock';
import {
  loadSavedKurals,
  removeSavedKural,
  saveKuralOffline,
  type SavedKuralEntry,
} from './utils/offlineSave';
import { buildKuralPath, parseAppRoute } from './utils/routes';
import {
  loadVoiceMode,
  resolveAudioUrl,
  saveVoiceMode,
  type VoiceMode,
} from './utils/voiceMode';

const LANG_SPLASH_KEY = 'kural_splash_seen_v2';

function hasExplicitUrlLang(pathname: string, search: string): boolean {
  const params = new URLSearchParams(search);
  if (params.get('lang')) return true;
  const parts = pathname.split('/').filter(Boolean);
  return parts.length >= 3 && parts[1] === 'kural';
}

function getInitialParams() {
  const defaultK = getDailyKuralId();
  const savedLang = localStorage.getItem('kural_lang') || 'en-US';
  const rawSavedMode = localStorage.getItem('kural_mode') || 'read';
  const savedMode: AgeMode = rawSavedMode === 'listen' || rawSavedMode === 'make' ? rawSavedMode : 'read';
  return parseAppRoute(window.location.pathname, window.location.search, savedLang, defaultK, savedMode);
}

function loadNumberList(key: string): number[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    if (Array.isArray(parsed?.completed)) return parsed.completed;
  } catch {
    // ignore storage errors
  }
  return [];
}

export default function App() {
  const init = useMemo(getInitialParams, []);
  const [manifest, setManifest] = useState<PwaManifest | null>(null);
  const [chapterTitles48, setChapterTitles48] = useState<Record<string, string[]> | null>(null);
  const [chapterData, setChapterData] = useState<ChapterData | null>(null);
  const [activeChapter, setActiveChapter] = useState<number>(init.chapter);
  const [activeKuralNum, setActiveKuralNum] = useState<number>(init.kural);
  const [mode, setMode] = useState<AgeMode>(init.mode);
  const [activeLang, setActiveLang] = useState<string>(init.lang);
  const [bedtime, setBedtime] = useState<boolean>(
    () => localStorage.getItem('kural_theme') !== 'day'
  );
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('splash') === '1' || window.location.pathname === '/welcome';
  });
  const [showLangSplash, setShowLangSplash] = useState<boolean>(() => {
    try {
      localStorage.removeItem('kural_lang_chosen');
      localStorage.removeItem('kural_first_visit');
    } catch {
      // ignore storage errors
    }
    if (hasExplicitUrlLang(window.location.pathname, window.location.search)) {
      try {
        localStorage.setItem(LANG_SPLASH_KEY, '1');
      } catch {
        // ignore storage errors
      }
      return false;
    }
    return localStorage.getItem(LANG_SPLASH_KEY) !== '1';
  });

  const [libraryOpen, setLibraryOpen] = useState<boolean>(false);
  const [langSheetOpen, setLangSheetOpen] = useState<boolean>(false);
  const [grownUpsOpen, setGrownUpsOpen] = useState<boolean>(false);
  const [savedOpen, setSavedOpen] = useState<boolean>(false);

  const [completedKurals, setCompletedKurals] = useState<number[]>(() => loadNumberList('kural_progress'));
  const [likedKurals, setLikedKurals] = useState<number[]>(() => loadNumberList('kural_likes'));
  const [savedKurals, setSavedKurals] = useState<SavedKuralEntry[]>(() => loadSavedKurals());
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [audioStatus, setAudioStatus] = useState<AudioStatus>('paused');
  const [audioTime, setAudioTime] = useState<number>(0);
  const [audioDur, setAudioDur] = useState<number>(0);
  const [voiceMode, setVoiceMode] = useState<VoiceMode>(() => loadVoiceMode());
  const [failedAudioUrl, setFailedAudioUrl] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState<boolean>(false);
  const {
    isIos,
    showInstallButton,
    helpOpen: installHelpOpen,
    closeHelp: closeInstallHelp,
    triggerInstall,
  } = usePwaInstall();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const userPausedRef = useRef<boolean>(false);
  const splashUnlockedUrlRef = useRef<string | null>(null);
  const justUnlockedAtRef = useRef<number>(0);
  const chapterCacheRef = useRef<Map<number, ChapterData>>(new Map());

  // Keep screen awake while audio is playing; release immediately when paused/ended
  useWakeLock(audioStatus === 'playing');

  useEffect(() => {
    fetch('/data/manifest.json')
      .then((r) => r.json())
      .then((m: PwaManifest) => setManifest(m))
      .catch(console.error);
    fetch('/data/chapter-titles-48l.json')
      .then((r) => r.json())
      .then((ct: Record<string, string[]>) => setChapterTitles48(ct))
      .catch(console.error);
  }, []);

  useEffect(() => {
    const cached = chapterCacheRef.current.get(activeChapter);
    if (cached) {
      setChapterData(cached);
      if (!cached.kurals.some((k) => k.n === activeKuralNum) && cached.kurals.length > 0) {
        setActiveKuralNum(cached.kurals[0].n);
      }
      return;
    }
    let cancelled = false;
    const padded = String(activeChapter).padStart(3, '0');
    fetch(`/data/chapters/ch_${padded}.json`)
      .then((r) => r.json())
      .then((d: ChapterData) => {
        chapterCacheRef.current.set(activeChapter, d);
        if (cancelled) return;
        setChapterData(d);
        if (!d.kurals.some((k) => k.n === activeKuralNum) && d.kurals.length > 0) {
          setActiveKuralNum(d.kurals[0].n);
        }
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [activeChapter]);

  // Persist state & sync clean per-Kural URL (/kural/:id or /:lang/kural/:id)
  useEffect(() => {
    localStorage.setItem('kural_last', String(activeKuralNum));
    localStorage.setItem('kural_lang', activeLang);
    localStorage.setItem('kural_mode', mode);
    const nextPath = buildKuralPath(activeKuralNum, activeLang, mode);
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (currentFull !== nextPath) {
      window.history.replaceState({}, '', nextPath);
    }
  }, [activeKuralNum, activeLang, mode]);

  // Handle browser Back / Forward navigation
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseAppRoute(window.location.pathname, window.location.search, activeLang, activeKuralNum, mode);
      setActiveChapter(parsed.chapter);
      setActiveKuralNum(parsed.kural);
      setActiveLang(parsed.lang);
      setMode(parsed.mode);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [activeLang, activeKuralNum, mode]);

  useEffect(() => {
    localStorage.setItem('kural_progress', JSON.stringify({ completed: completedKurals }));
  }, [completedKurals]);

  useEffect(() => {
    localStorage.setItem('kural_likes', JSON.stringify(likedKurals));
  }, [likedKurals]);

  const kural: KuralItem | null = useMemo(() => {
    if (!chapterData) return null;
    return chapterData.kurals.find((k) => k.n === activeKuralNum) || chapterData.kurals[0] || null;
  }, [chapterData, activeKuralNum]);

  const resolvedLang = useMemo(() => {
    if (!kural) return activeLang;
    if (kural.locales[activeLang]) return activeLang;
    if (kural.locales['en-US']) return 'en-US';
    return Object.keys(kural.locales)[0] || 'en-US';
  }, [kural, activeLang]);

  const localeMeta = manifest?.locales.find((l) => l.code === resolvedLang);
  const isRtl = Boolean(localeMeta?.rtl);
  const t = useMemo(() => getUiStrings(resolvedLang), [resolvedLang]);
  const rt = useMemo(() => getReelStrings(resolvedLang), [resolvedLang]);

  // Set root lang, dir, theme, and dynamic theme-color meta
  useEffect(() => {
    const root = document.documentElement;
    root.lang = resolvedLang;
    root.dir = isRtl ? 'rtl' : 'ltr';
  }, [resolvedLang, isRtl]);

  useEffect(() => {
    const theme = showSplash || showLangSplash || mode === 'listen' || bedtime ? 'night' : 'day';
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', getCssToken('--karungal'));
    }
  }, [showSplash, showLangSplash, mode, bedtime]);

  const audioTrack = useMemo(() => {
    if (!kural) return null;
    return kural.audio[resolvedLang] || null;
  }, [kural, resolvedLang]);

  const resolvedAudioUrl = useMemo(() => {
    if (!kural) return null;
    return resolveAudioUrl(audioTrack?.url, kural.n, resolvedLang, voiceMode);
  }, [audioTrack?.url, kural, resolvedLang, voiceMode]);

  const effectiveAudioUrl =
    resolvedAudioUrl && failedAudioUrl === resolvedAudioUrl
      ? (audioTrack?.url ?? null)
      : resolvedAudioUrl;

  const handleChangeVoiceMode = (nextMode: VoiceMode) => {
    userPausedRef.current = false;
    setAutoplayBlocked(false);
    setFailedAudioUrl(null);
    setVoiceMode(nextMode);
    saveVoiceMode(nextMode);
  };

  const narratedKuralsForLang = useMemo(() => {
    if (!manifest) return [];
    const list: number[] = [];
    for (const [kStr, langs] of Object.entries(manifest.audioKurals || {})) {
      if (langs.includes(resolvedLang)) list.push(Number(kStr));
    }
    return list.sort((a, b) => a - b);
  }, [manifest, resolvedLang]);

  useEffect(() => {
    if (mode === 'listen' && manifest && narratedKuralsForLang.length === 0) {
      setMode('read');
    }
  }, [mode, manifest, narratedKuralsForLang.length]);

  const attemptAutoplay = (el: HTMLAudioElement | null, resetTime = false) => {
    if (showSplash || showLangSplash || !el || !effectiveAudioUrl || userPausedRef.current) return;
    if (!resetTime && (!el.paused || el.ended)) return;
    if (resetTime) {
      el.load();
      el.currentTime = 0;
    }
    el.muted = false;
    el.playbackRate = playbackRate;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          setAudioStatus('playing');
          setAutoplayBlocked(false);
        })
        .catch((err: unknown) => {
          setAudioStatus('paused');
          const name =
            err && typeof err === 'object' && 'name' in err
              ? String((err as { name?: string }).name)
              : '';
          if (name === 'NotAllowedError') {
            setAutoplayBlocked(true);
          }
        });
    }
  };

  useEffect(() => {
    setAudioTime(0);
    userPausedRef.current = false;
    const el = audioRef.current;
    if (showSplash || showLangSplash || !el || !effectiveAudioUrl) {
      setAudioStatus('paused');
      setAutoplayBlocked(false);
      return;
    }
    // If splash click gesture already unlocked & started this exact URL, keep it playing smoothly
    if (splashUnlockedUrlRef.current === effectiveAudioUrl && !el.paused) {
      splashUnlockedUrlRef.current = null;
      setAudioStatus('playing');
      setAutoplayBlocked(false);
      return;
    }
    splashUnlockedUrlRef.current = null;
    attemptAutoplay(el, true);
  }, [activeKuralNum, effectiveAudioUrl, showSplash, showLangSplash]);

  // Stop audio immediately when user moves out of the app (tab switch, Home Screen, app switcher, lock)
  useEffect(() => {
    const pauseOnLeave = () => {
      const el = audioRef.current;
      if (el && !el.paused) {
        userPausedRef.current = true;
        el.pause();
      }
      setAudioStatus((prev) => (prev === 'ended' ? 'ended' : 'paused'));
    };

    const onVisibilityChange = () => {
      if (document.hidden || document.visibilityState === 'hidden') {
        pauseOnLeave();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', pauseOnLeave);
    document.addEventListener('freeze', pauseOnLeave);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', pauseOnLeave);
      document.removeEventListener('freeze', pauseOnLeave);
    };
  }, []);

  // Unlock autoplay on the very first user micro-interaction anywhere on the page
  useEffect(() => {
    if (!autoplayBlocked || showSplash || showLangSplash || !effectiveAudioUrl) return;
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'touchstart', 'keydown', 'click'];
    let unlocked = false;

    const cleanup = () => {
      events.forEach((ev) => window.removeEventListener(ev, unlock, true));
    };

    const unlock = () => {
      if (unlocked) return;
      if (userPausedRef.current) {
        unlocked = true;
        setAutoplayBlocked(false);
        cleanup();
        return;
      }
      const el = audioRef.current;
      if (!el) return;
      el.muted = false;
      el.playbackRate = playbackRate;
      justUnlockedAtRef.current = Date.now();
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            unlocked = true;
            justUnlockedAtRef.current = Date.now();
            setAudioStatus('playing');
            setAutoplayBlocked(false);
            cleanup();
          })
          .catch(() => {
            justUnlockedAtRef.current = 0;
          });
      }
    };

    events.forEach((ev) => window.addEventListener(ev, unlock, { capture: true }));
    return cleanup;
  }, [autoplayBlocked, showSplash, showLangSplash, effectiveAudioUrl, playbackRate]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, effectiveAudioUrl]);

  // Smooth ~15fps audioTime updates while playing for silky karaoke word-by-word highlighting
  useEffect(() => {
    if (audioStatus !== 'playing') return;
    let rafId = 0;
    let lastTick = 0;
    const tick = (ts: number) => {
      const el = audioRef.current;
      if (el && !el.paused) {
        if (ts - lastTick >= 64) {
          lastTick = ts;
          setAudioTime(el.currentTime);
        }
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [audioStatus]);

  const toggleBedtime = () => {
    setBedtime((prev) => {
      const next = !prev;
      localStorage.setItem('kural_theme', next ? 'night' : 'day');
      return next;
    });
  };

  const handleSelectPlaybackRate = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  const markCompleted = (kNum: number) => {
    setCompletedKurals((prev) => (prev.includes(kNum) ? prev : [...prev, kNum]));
  };

  const toggleLike = (kNum: number) => {
    setLikedKurals((prev) =>
      prev.includes(kNum) ? prev.filter((x) => x !== kNum) : [...prev, kNum]
    );
  };

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !effectiveAudioUrl) return;
    if (el.ended || audioStatus === 'ended') {
      userPausedRef.current = false;
      el.currentTime = 0;
      setAudioTime(0);
      el.play()
        .then(() => {
          setAudioStatus('playing');
          setAutoplayBlocked(false);
        })
        .catch(() => setAudioStatus('paused'));
    } else if (el.paused) {
      userPausedRef.current = false;
      el.play()
        .then(() => {
          setAudioStatus('playing');
          setAutoplayBlocked(false);
        })
        .catch(() => setAudioStatus('paused'));
    } else {
      if (Date.now() - justUnlockedAtRef.current < 400) {
        return;
      }
      userPausedRef.current = true;
      setAutoplayBlocked(false);
      el.pause();
      setAudioStatus('paused');
    }
  };

  const handleSeek = (timeSec: number) => {
    const el = audioRef.current;
    if (!el || !effectiveAudioUrl) return;
    userPausedRef.current = false;
    el.currentTime = Math.max(0, timeSec);
    setAudioTime(el.currentTime);
    if (el.paused) {
      el.play()
        .then(() => {
          setAudioStatus('playing');
          setAutoplayBlocked(false);
        })
        .catch(() => setAudioStatus('paused'));
    }
  };

  const script = kural ? kural.locales[resolvedLang] || kural.locales['en-US'] : null;

  // Dynamic document title & idle prefetch of neighbor Kurals
  useEffect(() => {
    if (!kural) return;
    const loc = kural.locales[resolvedLang] || kural.locales['en-US'];
    const title = cleanDisplayTitle(loc?.t || kural.t);
    document.title = `${t.kural} ${kural.n}: ${title} · ${t.appName}`;

    const neighborNums = Array.from(
      new Set([getAdjacentKuralNum(kural.n, 1), getAdjacentKuralNum(kural.n, -1)])
    );
    const idleCb = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const prefetchNeighbors = () => {
      neighborNums.forEach((n) => {
        const ch = Math.floor((n - 1) / 10) + 1;
        const cachedCh = chapterCacheRef.current.get(ch);
        if (!cachedCh) {
          const padded = String(ch).padStart(3, '0');
          fetch(`/data/chapters/ch_${padded}.json`)
            .then((r) => r.json())
            .then((d: ChapterData) => {
              chapterCacheRef.current.set(ch, d);
              const item = d.kurals.find((x) => x.n === n);
              const track = item?.audio[resolvedLang];
              const url = resolveAudioUrl(track?.url, n, resolvedLang, voiceMode);
              if (url) fetch(url).catch(() => {});
            })
            .catch(() => {});
        } else {
          const item = cachedCh.kurals.find((x) => x.n === n);
          const track = item?.audio[resolvedLang];
          const url = resolveAudioUrl(track?.url, n, resolvedLang, voiceMode);
          if (url) fetch(url).catch(() => {});
        }
      });
    };

    if (idleCb) {
      idleCb(prefetchNeighbors);
    } else {
      const timer = window.setTimeout(prefetchNeighbors, 800);
      return () => window.clearTimeout(timer);
    }
  }, [kural, resolvedLang, activeChapter, chapterData, voiceMode, t.kural, t.appName]);

  const jumpToKural = (ch: number, kNum: number) => {
    const nextPath = buildKuralPath(kNum, activeLang, 'read');
    if (`${window.location.pathname}${window.location.search}` !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setSavedOpen(false);
    setLibraryOpen(false);
    setMode('read');
    setActiveChapter(ch);
    setActiveKuralNum(kNum);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const jumpToKuralNum = (kNum: number) => {
    const clamped = Math.max(1, Math.min(1330, kNum));
    const ch = Math.floor((clamped - 1) / 10) + 1;
    jumpToKural(ch, clamped);
  };

  const openMode = (nextMode: AgeMode) => {
    setSavedOpen(false);
    setLibraryOpen(false);
    if (nextMode === 'listen' && narratedKuralsForLang.length > 0 && !narratedKuralsForLang.includes(activeKuralNum)) {
      jumpToKuralNum(narratedKuralsForLang[0]);
    }
    setMode(nextMode);
  };

  const selectLanguage = (code: string) => {
    localStorage.setItem(LANG_SPLASH_KEY, '1');
    localStorage.setItem('kural_lang', code);
    setActiveLang(code);
  };

  const handleSelectSplashLanguage = (code: string) => {
    localStorage.setItem(LANG_SPLASH_KEY, '1');
    localStorage.setItem('kural_lang', code);
    userPausedRef.current = false;
    setAutoplayBlocked(false);
    setFailedAudioUrl(null);
    setActiveLang(code);
    setShowLangSplash(false);

    // Synchronously unlock & play first Kural audio inside this real user click gesture
    const el = audioRef.current;
    if (el && kural) {
      const targetTrack = kural.audio[code] || null;
      const targetUrl = resolveAudioUrl(targetTrack?.url, kural.n, code, voiceMode);
      if (targetUrl) {
        splashUnlockedUrlRef.current = targetUrl;
        el.src = targetUrl;
        el.currentTime = 0;
        el.playbackRate = playbackRate;
        const playPromise = el.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              setAudioStatus('playing');
              setAutoplayBlocked(false);
            })
            .catch(() => {
              splashUnlockedUrlRef.current = null;
            });
        }
      }
    }
  };

  const audioElement = (
    <audio
      ref={audioRef}
      src={effectiveAudioUrl || undefined}
      autoPlay={!showSplash && !showLangSplash && Boolean(effectiveAudioUrl)}
      preload="auto"
      loop={mode === 'listen'}
      onLoadedData={(e) => {
        attemptAutoplay(e.currentTarget, false);
      }}
      onCanPlay={(e) => {
        attemptAutoplay(e.currentTarget, false);
      }}
      onPlay={() => {
        setAudioStatus('playing');
        setAutoplayBlocked(false);
      }}
      onPause={(e) => {
        if (!e.currentTarget.ended) {
          setAudioStatus('paused');
        }
      }}
      onTimeUpdate={(e) => setAudioTime(e.currentTarget.currentTime)}
      onLoadedMetadata={(e) => setAudioDur(e.currentTarget.duration)}
      onError={() => {
        if (
          voiceMode === 'kid' &&
          resolvedLang === 'en-US' &&
          resolvedAudioUrl &&
          audioTrack?.url &&
          resolvedAudioUrl !== audioTrack.url &&
          failedAudioUrl !== resolvedAudioUrl
        ) {
          setFailedAudioUrl(resolvedAudioUrl);
        }
      }}
      onEnded={() => {
        if (mode !== 'listen' && kural) {
          setAudioStatus('ended');
          markCompleted(kural.n);
        }
      }}
    />
  );

  if (showSplash) {
    return (
      <div className="relative min-h-dvh flex flex-col">
        {audioElement}
        <SplashScreen
          activeLang={resolvedLang}
          activeLangNative={localeMeta?.nat || 'English'}
          onBegin={() => {
            localStorage.setItem('kural_splash_seen_v2', '1');
            setShowSplash(false);
          }}
          onOpenLanguage={() => setLangSheetOpen(true)}
        />
        {manifest && (
          <LanguageSheet
            open={langSheetOpen}
            onClose={() => setLangSheetOpen(false)}
            locales={manifest.locales}
            availableCodes={manifest.locales.map((l) => l.code)}
            audioCodes={manifest.audioKurals[String(activeKuralNum)] || []}
            activeLang={resolvedLang}
            onSelect={selectLanguage}
          />
        )}
      </div>
    );
  }

  if (showLangSplash) {
    return (
      <div className="relative min-h-dvh flex flex-col">
        {audioElement}
        {manifest ? (
          <LanguageSplash
            locales={manifest.locales}
            audioCodes={manifest.audioKurals[String(activeKuralNum)] || []}
            onSelect={handleSelectSplashLanguage}
          />
        ) : (
          <div className="min-h-dvh flex items-center justify-center p-6 bg-olai">
            <div className="kv-card text-center kv-text-body text-mai">
              {t.appName}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!manifest || !chapterData || !kural || !script) {
    return (
      <div className="relative min-h-dvh flex flex-col">
        {audioElement}
        <div className="min-h-dvh flex items-center justify-center p-6 bg-olai">
          <div className="kv-card text-center kv-text-body text-mai">
            {t.appName}
          </div>
        </div>
      </div>
    );
  }

  const availableLocaleCodes = Object.keys(kural.locales);
  const audioCodesForKural = Object.keys(kural.audio);
  const localizedChapterTitles = chapterTitles48?.[resolvedLang] || null;
  const localizedChapterName =
    localizedChapterTitles?.[chapterData.chapter_number - 1] ||
    (resolvedLang === 'ta-IN' ? chapterData.chapter_tamil : chapterData.chapter_english);
  const canListen = narratedKuralsForLang.length > 0;
  const isCurrentKuralSaved = savedKurals.some((entry) => entry.n === kural.n);

  const toggleSaveCurrentKural = () => {
    if (isCurrentKuralSaved) {
      removeSavedKural(kural.n).then(setSavedKurals).catch(console.error);
    } else {
      const entry: SavedKuralEntry = {
        n: kural.n,
        ch: chapterData.chapter_number,
        title: cleanDisplayTitle(script.t || kural.t),
        l1: kural.l1,
        l2: kural.l2,
        ct: (script.ct || script.c || '').trim(),
        story: script.s,
        meaning: script.m,
        lang: resolvedLang,
        infographic: kural.infographic,
        audioUrl: effectiveAudioUrl,
        savedAt: Date.now(),
      };
      saveKuralOffline(entry).then(setSavedKurals).catch(console.error);
    }
  };

  const activeDockTab: 'feed' | 'explore' | 'share' | 'listen' | 'saved' = libraryOpen
    ? 'explore'
    : grownUpsOpen || mode === 'make'
      ? 'share'
      : savedOpen
        ? 'saved'
        : mode === 'listen'
          ? 'listen'
          : 'feed';

  const isListenScreen = !savedOpen && mode === 'listen';
  const isFeedOverlayHeader = !savedOpen && mode === 'read' && !libraryOpen;
  const activeViewKey = savedOpen ? 'saved' : mode;

  return (
    <div
      className={`relative flex flex-col ${
        isListenScreen ? 'h-dvh overflow-hidden' : 'min-h-dvh'
      }`}
    >
      {audioElement}

      {/* Persistent Mobile Header (always visible on <1024px across Feed, Explore, Listen, Saved, and Remix) */}
      <header
        className={`lg:hidden z-40 shrink-0 px-4 transition-colors duration-200 ${
          isFeedOverlayHeader
            ? 'fixed inset-x-0 top-0 pt-3 pb-3 kv-reel-scrim-top'
            : libraryOpen
              ? 'fixed inset-x-0 top-0 py-2.5 bg-sangu border-b border-line'
              : 'sticky top-0 py-2.5 bg-sangu border-b border-line'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setLibraryOpen(false);
              setGrownUpsOpen(false);
              setSavedOpen(false);
              setMode('read');
            }}
            className="min-w-0 flex-1 text-start cursor-pointer kv-tap"
          >
            <span
              className={`kv-text-label leading-tight break-words ${
                isFeedOverlayHeader ? 'text-on-karungal' : 'text-mai'
              }`}
            >
              {t.brandShort}
            </span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {showInstallButton && (
              <button
                type="button"
                onClick={triggerInstall}
                className={`w-9 h-9 rounded-full grid place-items-center cursor-pointer kv-tap ${
                  isFeedOverlayHeader
                    ? 'kv-reel-hud'
                    : 'bg-olai border border-line-strong text-mai'
                }`}
                aria-label={rt.installApp}
                title={rt.installApp}
              >
                <Download className="w-4 h-4 text-manjal" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setLangSheetOpen(true)}
              className={`min-h-[36px] px-2.5 py-1 rounded-kv-bead kv-text-caption font-semibold inline-flex items-center gap-1 cursor-pointer kv-tap ${
                isFeedOverlayHeader
                  ? 'kv-reel-hud'
                  : 'bg-olai border border-line-strong text-mai'
              }`}
              aria-label={t.chooseLanguage}
            >
              <Globe className="w-3.5 h-3.5 text-manjal" />
              <span>{localeMeta?.nat || resolvedLang}</span>
            </button>
            <button
              type="button"
              onClick={toggleBedtime}
              className={`w-9 h-9 rounded-full grid place-items-center cursor-pointer kv-tap ${
                isFeedOverlayHeader
                  ? 'kv-reel-hud'
                  : 'bg-olai border border-line-strong text-mai'
              }`}
              aria-label={bedtime ? rt.dayTheme : rt.nightLabel}
            >
              {bedtime ? (
                <Sun className="w-4 h-4 text-manjal" />
              ) : (
                <AgalLampIcon className="w-4 h-4 text-manjal" />
              )}
            </button>
          </div>
        </div>

        {resolvedLang === 'en-US' && !libraryOpen && !savedOpen && (
          <div className="mt-2 flex items-center justify-end">
            <VoiceModeToggle
              langCode={resolvedLang}
              voiceMode={voiceMode}
              onChange={handleChangeVoiceMode}
              variant={isFeedOverlayHeader ? 'hud' : 'surface'}
            />
          </div>
        )}
      </header>

      {/* Secondary Views (Saved / Listen / Make Remix) with clean Desktop Back-to-Feed Bar */}
      {savedOpen || mode !== 'read' ? (
        <div
          key={activeViewKey}
          className={`kv-view-enter flex flex-col flex-1 ${
            isListenScreen ? 'min-h-0 overflow-hidden' : ''
          }`}
        >
          <header className="hidden lg:flex kv-bar shrink-0">
            <button
              type="button"
              onClick={() => {
                setSavedOpen(false);
                setMode('read');
              }}
              className="kv-btn kv-tap"
            >
              <ArrowLeft className="w-4 h-4 kv-points" />
              <span>{rt.navFeed}</span>
            </button>

            <span className="kv-bar__brand">
              <span>{t.brandShort}</span>
            </span>

            <div className="kv-bar__end flex items-center gap-2">
              <VoiceModeToggle
                langCode={resolvedLang}
                voiceMode={voiceMode}
                onChange={handleChangeVoiceMode}
                variant="surface"
              />
              {showInstallButton && (
                <button
                  type="button"
                  onClick={triggerInstall}
                  className="kv-btn kv-tap"
                  aria-label={rt.installApp}
                >
                  <Download className="w-4 h-4 text-manjal" />
                  <span>{rt.installApp}</span>
                </button>
              )}
              <button
                type="button"
                onClick={toggleBedtime}
                className="kv-btn kv-tap"
                aria-label={bedtime ? rt.dayTheme : rt.nightLabel}
              >
                {bedtime ? <Sun className="w-4 h-4 text-manjal" /> : <AgalLampIcon className="w-4 h-4 text-venkalam" />}
              </button>
              <button
                type="button"
                onClick={() => setLangSheetOpen(true)}
                className="kv-btn kv-tap"
                aria-label={t.chooseLanguage}
              >
                <Globe className="w-4 h-4" />
                <span>{localeMeta?.nat || resolvedLang}</span>
              </button>
            </div>
          </header>

          {savedOpen ? (
            <SavedView
              saved={savedKurals}
              langCode={resolvedLang}
              onOpenKural={(ch, n) => jumpToKural(ch, n)}
              onRemove={(n) => {
                removeSavedKural(n).then(setSavedKurals).catch(console.error);
              }}
            />
          ) : mode === 'listen' ? (
            <ListenView
              kural={kural}
              script={script}
              audioTrack={audioTrack}
              langCode={resolvedLang}
              isPlaying={audioStatus === 'playing'}
              autoplayBlocked={autoplayBlocked}
              audioTime={audioTime}
              audioDur={audioDur}
              narratedKurals={narratedKuralsForLang}
              onTogglePlay={togglePlay}
              onSeek={handleSeek}
              onJumpToKuralNum={jumpToKuralNum}
            />
          ) : (
            <main className="kv-foreground w-full max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-24 lg:pb-6 flex-1">
              <MakeView
                kural={kural}
                script={script}
                audioTrack={audioTrack}
                langCode={resolvedLang}
                voiceMode={voiceMode}
                isRtl={isRtl}
                onOpenGrownUps={() => setGrownUpsOpen(true)}
              />
            </main>
          )}
        </div>
      ) : (
        /* Primary Live-App Kalvettu x Instagram Reels View */
        <div key="feed" className="kv-view-enter flex-1">
          <ReelsFeedView
            kural={kural}
            chapterData={chapterData}
            localizedChapterName={localizedChapterName}
            script={script}
            audioTrack={audioTrack}
            langCode={resolvedLang}
            localeNativeName={localeMeta?.nat || resolvedLang}
            audioStatus={audioStatus}
            autoplayBlocked={autoplayBlocked}
            audioTime={audioTime}
            audioDur={audioDur}
            playbackRate={playbackRate}
            voiceMode={voiceMode}
            bedtime={bedtime}
            completedCount={completedKurals.length}
            likedKurals={likedKurals}
            isSaved={isCurrentKuralSaved}
            savedCount={savedKurals.length}
            onToggleLike={toggleLike}
            onToggleSave={toggleSaveCurrentKural}
            onTogglePlay={togglePlay}
            onSelectPlaybackRate={handleSelectPlaybackRate}
            onChangeVoiceMode={handleChangeVoiceMode}
            onToggleBedtime={toggleBedtime}
            onSeek={handleSeek}
            onJumpToKuralNum={jumpToKuralNum}
            onOpenLanguage={() => setLangSheetOpen(true)}
            onOpenLibrary={() => setLibraryOpen(true)}
            onOpenShare={() => setGrownUpsOpen(true)}
            onOpenSaved={() => setSavedOpen(true)}
            onOpenMode={openMode}
            canListen={canListen}
            showInstallButton={showInstallButton}
            onInstallApp={triggerInstall}
          />
        </div>
      )}

      {/* Persistent Mobile Bottom Dock (always visible on <1024px across Feed, Explore, Share, Listen, Saved, and Remix) */}
      <nav
        className="lg:hidden kv-reel-dock kv-reel-hud"
        aria-label={rt.navFeed}
      >
        <button
          type="button"
          onClick={() => {
            setLibraryOpen(false);
            setGrownUpsOpen(false);
            setSavedOpen(false);
            setMode('read');
          }}
          className={`flex flex-col items-center justify-center min-w-[48px] min-h-[44px] cursor-pointer kv-tap ${
            activeDockTab === 'feed' ? 'text-manjal' : 'text-on-karungal'
          }`}
        >
          <OlaiFeedIcon className="w-5 h-5" />
          <span className="kv-text-caption">{rt.navFeed}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setGrownUpsOpen(false);
            setSavedOpen(false);
            setLibraryOpen((open) => !open);
          }}
          className={`flex flex-col items-center justify-center min-w-[48px] min-h-[44px] cursor-pointer kv-tap ${
            activeDockTab === 'explore' ? 'text-manjal' : 'text-on-karungal'
          }`}
        >
          <KolamExploreIcon className="w-5 h-5" />
          <span className="kv-text-caption">{rt.navExplore}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setLibraryOpen(false);
            setGrownUpsOpen(true);
          }}
          className="w-11 h-9 rounded-kv-bead bg-manjal text-on-manjal grid place-items-center shrink-0 cursor-pointer kv-tap shadow-lift"
          aria-label={rt.share}
        >
          <KalvettuShareIcon className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setLibraryOpen(false);
            setGrownUpsOpen(false);
            setSavedOpen(false);
            if (canListen) {
              openMode('listen');
            } else {
              togglePlay();
            }
          }}
          className={`flex flex-col items-center justify-center min-w-[48px] min-h-[44px] cursor-pointer kv-tap ${
            activeDockTab === 'listen' ? 'text-manjal' : 'text-on-karungal'
          }`}
        >
          <YaazhListenIcon className="w-5 h-5" />
          <span className="kv-text-caption">{rt.navListen}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setLibraryOpen(false);
            setGrownUpsOpen(false);
            setSavedOpen(true);
          }}
          className={`flex flex-col items-center justify-center min-w-[48px] min-h-[44px] cursor-pointer kv-tap ${
            activeDockTab === 'saved' ? 'text-manjal' : 'text-on-karungal'
          }`}
        >
          <LotusSavedIcon className="w-5 h-5" filled={savedKurals.length > 0} />
          <span className="kv-text-caption">{rt.navSaved}</span>
        </button>
      </nav>

      {/* Sheets & Library Drawer */}
      <LanguageSheet
        open={langSheetOpen}
        onClose={() => setLangSheetOpen(false)}
        locales={manifest.locales}
        availableCodes={availableLocaleCodes}
        audioCodes={audioCodesForKural}
        activeLang={resolvedLang}
        onSelect={selectLanguage}
      />

      <GrownUpsSheet
        open={grownUpsOpen}
        onClose={() => setGrownUpsOpen(false)}
        kural={kural}
        script={script}
        langCode={resolvedLang}
        isRtl={isRtl}
        bedtime={bedtime}
        onToggleBedtime={toggleBedtime}
        onOpenRemix={() => {
          setGrownUpsOpen(false);
          openMode('make');
        }}
        canInstall={showInstallButton}
        onInstall={triggerInstall}
        onResetProgress={() => {
          setCompletedKurals([]);
          setLikedKurals([]);
          localStorage.removeItem('kural_progress');
          localStorage.removeItem('kural_likes');
        }}
      />

      <InstallAppSheet
        open={installHelpOpen}
        onClose={closeInstallHelp}
        langCode={resolvedLang}
        isIos={isIos}
      />

      <LibraryDrawer
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        chapters={manifest.chapters}
        localizedChapterTitles={localizedChapterTitles}
        activeChapter={activeChapter}
        activeKuralNum={kural.n}
        completedKurals={completedKurals}
        langCode={resolvedLang}
        onSelectKural={jumpToKural}
      />
    </div>
  );
}
