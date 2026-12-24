import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Globe } from 'lucide-react';
import type { AgeMode, ChapterData, KuralItem, PwaManifest } from './types';
import { BookMarkIcon } from './components/BookMarkIcon';
import { SplashScreen } from './components/SplashScreen';
import { ReelsFeedView } from './components/ReelsFeedView';
import { LanguageSheet } from './components/LanguageSheet';
import { GrownUpsSheet } from './components/GrownUpsSheet';
import { LibraryDrawer } from './components/LibraryDrawer';
import { ListenView } from './components/ListenView';
import { MakeView } from './components/MakeView';
import { getTodaysStarterKural } from './data/starterTopics';
import { cleanDisplayTitle, getCssToken, getReelStrings, getUiStrings } from './utils/i18n';
import { buildKuralPath, parseAppRoute } from './utils/routes';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function getInitialParams() {
  const defaultK = Number(localStorage.getItem('kural_last') || '') || getTodaysStarterKural();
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
  const [bedtime, setBedtime] = useState<boolean>(false);
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('splash') === '1' || window.location.pathname === '/welcome';
  });

  const [libraryOpen, setLibraryOpen] = useState<boolean>(false);
  const [langSheetOpen, setLangSheetOpen] = useState<boolean>(false);
  const [grownUpsOpen, setGrownUpsOpen] = useState<boolean>(false);

  const [completedKurals, setCompletedKurals] = useState<number[]>(() => loadNumberList('kural_progress'));
  const [likedKurals, setLikedKurals] = useState<number[]>(() => loadNumberList('kural_likes'));
  const [slowMode, setSlowMode] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioTime, setAudioTime] = useState<number>(0);
  const [audioDur, setAudioDur] = useState<number>(0);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);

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
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    const padded = String(activeChapter).padStart(3, '0');
    fetch(`/data/chapters/ch_${padded}.json`)
      .then((r) => r.json())
      .then((d: ChapterData) => {
        setChapterData(d);
        if (!d.kurals.some((k) => k.n === activeKuralNum) && d.kurals.length > 0) {
          setActiveKuralNum(d.kurals[0].n);
        }
      })
      .catch(console.error);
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
    const theme = showSplash || mode === 'listen' || bedtime ? 'night' : 'day';
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', getCssToken('--karungal'));
    }
  }, [showSplash, mode, bedtime]);

  const audioTrack = useMemo(() => {
    if (!kural) return null;
    return kural.audio[resolvedLang] || null;
  }, [kural, resolvedLang]);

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

  useEffect(() => {
    setIsPlaying(false);
    setAudioTime(0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [activeKuralNum, audioTrack?.url]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = slowMode ? 0.75 : 1;
    }
  }, [slowMode]);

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
    if (!el || !audioTrack) return;
    if (el.paused) {
      el.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleSeek = (timeSec: number) => {
    const el = audioRef.current;
    if (!el || !audioTrack) return;
    el.currentTime = Math.max(0, timeSec);
    setAudioTime(el.currentTime);
    if (el.paused) {
      el.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const script = kural ? kural.locales[resolvedLang] || kural.locales['en-US'] : null;

  // Dynamic document title & idle prefetch of neighbor Kurals
  useEffect(() => {
    if (!kural) return;
    const loc = kural.locales[resolvedLang] || kural.locales['en-US'];
    const title = cleanDisplayTitle(loc?.t || kural.t);
    document.title = `${t.kural} ${kural.n}: ${title} · ${t.appName}`;

    const neighborNums = [kural.n + 1, kural.n - 1].filter((n) => n >= 1 && n <= 1330);
    const idleCb = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const prefetchNeighbors = () => {
      neighborNums.forEach((n) => {
        const ch = Math.floor((n - 1) / 10) + 1;
        if (ch !== activeChapter) {
          const padded = String(ch).padStart(3, '0');
          fetch(`/data/chapters/ch_${padded}.json`).catch(() => {});
        }
      });
      if (chapterData) {
        neighborNums.forEach((n) => {
          const item = chapterData.kurals.find((x) => x.n === n);
          const track = item?.audio[resolvedLang];
          if (track?.url) {
            fetch(track.url).catch(() => {});
          }
        });
      }
    };

    if (idleCb) {
      idleCb(prefetchNeighbors);
    } else {
      const timer = window.setTimeout(prefetchNeighbors, 800);
      return () => window.clearTimeout(timer);
    }
  }, [kural, resolvedLang, activeChapter, chapterData, t.kural, t.appName]);

  const jumpToKural = (ch: number, kNum: number) => {
    const nextPath = buildKuralPath(kNum, activeLang, 'read');
    if (`${window.location.pathname}${window.location.search}` !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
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
    if (nextMode === 'listen' && narratedKuralsForLang.length > 0 && !narratedKuralsForLang.includes(activeKuralNum)) {
      jumpToKuralNum(narratedKuralsForLang[0]);
    }
    setMode(nextMode);
  };

  if (showSplash) {
    return (
      <>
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
            onSelect={(code) => setActiveLang(code)}
          />
        )}
      </>
    );
  }

  if (!manifest || !chapterData || !kural || !script) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6 bg-olai">
        <div className="kv-card text-center kv-text-body text-mai">
          {t.appName}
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

  return (
    <div className="relative min-h-dvh flex flex-col">
      {audioTrack && (
        <audio
          ref={audioRef}
          src={audioTrack.url}
          loop={mode === 'listen'}
          onTimeUpdate={(e) => setAudioTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setAudioDur(e.currentTarget.duration)}
          onEnded={() => {
            if (mode !== 'listen') {
              setIsPlaying(false);
              markCompleted(kural.n);
            }
          }}
        />
      )}

      {/* Secondary Modes (Listen / Make Remix) with clean Back-to-Feed Kalvettu Bar */}
      {mode !== 'read' ? (
        <>
          <header className="kv-bar">
            <button
              type="button"
              onClick={() => setMode('read')}
              className="kv-btn"
            >
              <ArrowLeft className="w-4 h-4 kv-points" />
              <span>{rt.navFeed}</span>
            </button>

            <span className="kv-bar__brand">
              <BookMarkIcon className="w-7 h-5" />
              <span>{t.brandShort}</span>
            </span>

            <div className="kv-bar__end">
              <button
                type="button"
                onClick={() => setLangSheetOpen(true)}
                className="kv-btn"
                aria-label={t.chooseLanguage}
              >
                <Globe className="w-4 h-4" />
                <span>{localeMeta?.nat || resolvedLang}</span>
              </button>
            </div>
          </header>

          {mode === 'listen' ? (
            <ListenView
              kural={kural}
              script={script}
              audioTrack={audioTrack}
              langCode={resolvedLang}
              isPlaying={isPlaying}
              narratedKurals={narratedKuralsForLang}
              onTogglePlay={togglePlay}
              onJumpToKuralNum={jumpToKuralNum}
            />
          ) : (
            <main className="kv-foreground w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 flex-1">
              <MakeView
                kural={kural}
                script={script}
                audioTrack={audioTrack}
                langCode={resolvedLang}
                isRtl={isRtl}
                onOpenGrownUps={() => setGrownUpsOpen(true)}
              />
            </main>
          )}
        </>
      ) : (
        /* Primary Live-App Kalvettu x Instagram Reels View */
        <ReelsFeedView
          kural={kural}
          chapterData={chapterData}
          localizedChapterName={localizedChapterName}
          script={script}
          audioTrack={audioTrack}
          langCode={resolvedLang}
          localeNativeName={localeMeta?.nat || resolvedLang}
          isPlaying={isPlaying}
          audioTime={audioTime}
          audioDur={audioDur}
          slowMode={slowMode}
          bedtime={bedtime}
          completedCount={completedKurals.length}
          likedKurals={likedKurals}
          onToggleLike={toggleLike}
          onTogglePlay={togglePlay}
          onToggleSlow={() => setSlowMode((s) => !s)}
          onToggleBedtime={() => setBedtime((b) => !b)}
          onSeek={handleSeek}
          onJumpToKuralNum={jumpToKuralNum}
          onOpenLanguage={() => setLangSheetOpen(true)}
          onOpenLibrary={() => setLibraryOpen(true)}
          onOpenShare={() => setGrownUpsOpen(true)}
          onOpenMode={openMode}
          canListen={canListen}
        />
      )}

      {/* Sheets & Library Drawer */}
      <LanguageSheet
        open={langSheetOpen}
        onClose={() => setLangSheetOpen(false)}
        locales={manifest.locales}
        availableCodes={availableLocaleCodes}
        audioCodes={audioCodesForKural}
        activeLang={resolvedLang}
        onSelect={(code) => setActiveLang(code)}
      />

      <GrownUpsSheet
        open={grownUpsOpen}
        onClose={() => setGrownUpsOpen(false)}
        kural={kural}
        script={script}
        langCode={resolvedLang}
        isRtl={isRtl}
        bedtime={bedtime}
        onToggleBedtime={() => setBedtime((b) => !b)}
        canInstall={Boolean(installEvent)}
        onInstall={async () => {
          if (!installEvent) return;
          await installEvent.prompt();
          setInstallEvent(null);
        }}
        onResetProgress={() => {
          setCompletedKurals([]);
          setLikedKurals([]);
          localStorage.removeItem('kural_progress');
          localStorage.removeItem('kural_likes');
        }}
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
