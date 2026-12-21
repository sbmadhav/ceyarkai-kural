import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Globe, Share2 } from 'lucide-react';
import type { AgeMode, ChapterData, KuralItem, PwaManifest } from './types';
import { BookMarkIcon } from './components/BookMarkIcon';
import { KalvettuGround } from './components/KalvettuGround';
import { SplashScreen } from './components/SplashScreen';
import { HomeView } from './components/HomeView';
import { LanguageSheet } from './components/LanguageSheet';
import { GrownUpsSheet } from './components/GrownUpsSheet';
import { LibraryDrawer } from './components/LibraryDrawer';
import { KalvettuPlayer } from './components/KalvettuPlayer';
import { KuralLeafTiles } from './components/KuralLeafTiles';
import { ListenView } from './components/ListenView';
import { MakeView } from './components/MakeView';
import { findTopicForKural, getTopicLabel } from './data/starterTopics';
import { cleanDisplayTitle, formatNum, getCssToken, getUiStrings } from './utils/i18n';
import { buildKuralPath, parseAppRoute } from './utils/routes';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function getInitialParams() {
  const savedK = Number(localStorage.getItem('kural_last') || '1') || 1;
  const savedLang = localStorage.getItem('kural_lang') || 'en-US';
  const rawSavedMode = localStorage.getItem('kural_mode') || 'read';
  const savedMode: AgeMode = rawSavedMode === 'listen' || rawSavedMode === 'make' ? rawSavedMode : 'read';
  return parseAppRoute(window.location.pathname, window.location.search, savedLang, savedK, savedMode);
}

function loadCompletedKurals(): number[] {
  try {
    const raw = localStorage.getItem('kural_progress');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.completed)) return parsed.completed;
    }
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
  const [view, setView] = useState<'home' | 'kural'>(init.isHome ? 'home' : 'kural');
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

  const [completedKurals, setCompletedKurals] = useState<number[]>(loadCompletedKurals);
  const [slowMode, setSlowMode] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioTime, setAudioTime] = useState<number>(0);
  const [audioDur, setAudioDur] = useState<number>(0);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const storyCardRef = useRef<HTMLDivElement | null>(null);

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

  // Persist state & sync clean URL (/ for Home, /kural/:id or /:lang/kural/:id for Kural)
  useEffect(() => {
    localStorage.setItem('kural_last', String(activeKuralNum));
    localStorage.setItem('kural_lang', activeLang);
    localStorage.setItem('kural_mode', mode);
    if (view === 'home') {
      if (window.location.pathname !== '/' || window.location.search !== '') {
        window.history.replaceState({}, '', '/');
      }
      return;
    }
    const nextPath = buildKuralPath(activeKuralNum, activeLang, mode);
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (currentFull !== nextPath) {
      window.history.replaceState({}, '', nextPath);
    }
  }, [view, activeKuralNum, activeLang, mode]);

  // Handle browser Back / Forward navigation across Home & Kural URLs
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseAppRoute(window.location.pathname, window.location.search, activeLang, activeKuralNum, mode);
      setView(parsed.isHome ? 'home' : 'kural');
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

  // Set root lang, dir, theme, and dynamic theme-color meta (Section 4.4 & 8)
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

  // Strict language-matched audio only (Section 6.6: never silently play en-US under translated text)
  const audioTrack = useMemo(() => {
    if (!kural) return null;
    return kural.audio[resolvedLang] || null;
  }, [kural, resolvedLang]);

  // Kurals narrated in the currently selected language (for Listen mode stepping)
  const narratedKuralsForLang = useMemo(() => {
    if (!manifest) return [];
    const list: number[] = [];
    for (const [kStr, langs] of Object.entries(manifest.audioKurals || {})) {
      if (langs.includes(resolvedLang)) list.push(Number(kStr));
    }
    return list.sort((a, b) => a - b);
  }, [manifest, resolvedLang]);

  // If user switches to a language with no narrated kurals while in Listen mode, switch to Read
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

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !audioTrack) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleSeek = (timeSec: number) => {
    if (!audioRef.current) return;
    const clamped = Math.max(0, Math.min(audioDur || audioTrack?.dur || 999, timeSec));
    audioRef.current.currentTime = clamped;
    setAudioTime(clamped);
  };

  const handleJumpToKuralAudio = () => {
    if (!audioRef.current || !audioTrack) return;
    const target = audioTrack.kuralStart ?? 0;
    audioRef.current.currentTime = target;
    setAudioTime(target);
    audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
  };

  // Update document title per Kural & predictively prefetch neighbor audio/chapters
  useEffect(() => {
    if (!kural) return;
    const locTitle = cleanDisplayTitle(kural.locales[resolvedLang]?.t || kural.t);
    document.title = `${t.kural} ${formatNum(resolvedLang, kural.n)}: ${locTitle} · ${t.appName}`;

    const idleCb = (window as unknown as { requestIdleCallback?: (fn: () => void) => number }).requestIdleCallback;
    const prefetchNeighbors = () => {
      const neighborNums = [kural.n + 1, kural.n + 2, kural.n - 1].filter((n) => n >= 1 && n <= 1330);
      const neighborChapters = new Set(neighborNums.map((n) => Math.floor((n - 1) / 10) + 1));
      neighborChapters.forEach((ch) => {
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

  const goHome = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
    if (window.location.pathname !== '/' || window.location.search !== '') {
      window.history.pushState({}, '', '/');
    }
    setMode('read');
    setView('home');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const jumpToKural = (ch: number, kNum: number) => {
    const nextPath = buildKuralPath(kNum, activeLang, 'read');
    if (`${window.location.pathname}${window.location.search}` !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setMode('read');
    setView('kural');
    setActiveChapter(ch);
    setActiveKuralNum(kNum);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const jumpToKuralNum = (kNum: number) => {
    const clamped = Math.max(1, Math.min(1330, kNum));
    const ch = Math.floor((clamped - 1) / 10) + 1;
    jumpToKural(ch, clamped);
  };

  const script = kural?.locales[resolvedLang] || null;

  // Split story into sentences so tapping a sentence seeks the story portion of audio
  const storySentences = useMemo(() => {
    if (!script?.s) return [];
    const parts = script.s.match(/[^.!?।。！？]+[.!?।。！？]?/g);
    return parts ? parts.map((s) => s.trim()).filter(Boolean) : [script.s];
  }, [script?.s]);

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
      <div className="min-h-dvh flex items-center justify-center p-6">
        <div className="kv-card text-center kv-text-body text-mai">
          {t.appName}
        </div>
      </div>
    );
  }

  const availableLocaleCodes = Object.keys(kural.locales);
  const audioCodesForKural = Object.keys(kural.audio);
  const completedSet = new Set(completedKurals);
  const localizedChapterTitles = chapterTitles48?.[resolvedLang] || null;
  const localizedChapterName =
    localizedChapterTitles?.[chapterData.chapter_number - 1] ||
    (resolvedLang === 'ta-IN' ? chapterData.chapter_tamil : chapterData.chapter_english);
  const bookName =
    chapterData.book_number === 1
      ? t.bookVirtue
      : chapterData.book_number === 2
        ? t.bookWealth
        : t.bookLove;
  const displayTitle = cleanDisplayTitle(script.t || kural.t);
  const hasPicture = Boolean(kural.infographic);
  const hasAudio = Boolean(audioTrack);
  const activeTopic = findTopicForKural(kural.n);
  const activeTopicLabel = activeTopic ? getTopicLabel(activeTopic, resolvedLang) : null;

  return (
    <div className="relative min-h-dvh flex flex-col">
      {mode !== 'listen' && (
        <KalvettuGround
          chapterNumber={chapterData.chapter_number}
          bookNumber={chapterData.book_number}
        />
      )}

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

      {/* Clean, sunlit 3-button family header */}
      <header className="kv-bar">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            goHome();
          }}
          className="kv-bar__brand"
        >
          <BookMarkIcon className="w-8 h-6" />
          <span>{t.brandShort}</span>
        </a>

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

          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
            className="kv-btn"
          >
            <BookOpen className="w-4 h-4" />
            <span>{t.library}</span>
          </button>

          <button
            type="button"
            onClick={() => setGrownUpsOpen(true)}
            className="kv-btn"
            aria-label={t.shareLink}
          >
            <Share2 className="w-4 h-4" />
            <span className="hidden sm:inline">{t.shareLink}</span>
          </button>
        </div>
      </header>

      {/* HOME PAGE: Today's Story + 8 Kid-Friendly Topic Cards */}
      {view === 'home' ? (
        <main className="kv-foreground flex-1">
          <HomeView
            langCode={resolvedLang}
            onOpenKural={(kNum) => jumpToKuralNum(kNum)}
            onOpenLibrary={() => setLibraryOpen(true)}
          />
        </main>
      ) : mode === 'listen' ? (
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
        <main className="kv-foreground w-full max-w-[1040px] mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6 flex-1">
          {mode === 'make' ? (
            <MakeView
              kural={kural}
              script={script}
              audioTrack={audioTrack}
              langCode={resolvedLang}
              isRtl={isRtl}
              onOpenGrownUps={() => setGrownUpsOpen(true)}
            />
          ) : (
            <article className="space-y-6">
              {/* Quiet top navigation row: Back to Home + Topic/Chapter label + Prev/Next */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={goHome}
                    className="kv-btn kv-btn--quiet px-2 min-h-[44px]"
                  >
                    <ArrowLeft className="w-4 h-4 kv-points" />
                    <span>{t.brandShort}</span>
                  </button>
                  <span className="kv-text-caption text-mai-soft">
                    · {activeTopicLabel ? activeTopicLabel.title : localizedChapterName} · #{formatNum(resolvedLang, kural.n)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {kural.n > 1 && (
                    <button
                      type="button"
                      onClick={() => jumpToKuralNum(kural.n - 1)}
                      className="kv-btn px-3 min-h-[44px]"
                      aria-label={t.prevKural}
                    >
                      <ChevronLeft className="w-4 h-4 kv-points" />
                    </button>
                  )}
                  {kural.n < 1330 && (
                    <button
                      type="button"
                      onClick={() => jumpToKuralNum(kural.n + 1)}
                      className="kv-btn px-3 min-h-[44px]"
                      aria-label={t.nextKural}
                    >
                      <ChevronRight className="w-4 h-4 kv-points" />
                    </button>
                  )}
                </div>
              </div>

              {/* Topic story switcher pills when browsing a Starter Topic */}
              {activeTopic && (
                <nav className="flex flex-wrap items-center gap-2" aria-label={activeTopicLabel?.title}>
                  {activeTopic.kurals.map((num, idx) => {
                    const isCurrent = num === kural.n;
                    const isDone = completedSet.has(num);
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => jumpToKuralNum(num)}
                        aria-current={isCurrent ? 'page' : undefined}
                        className={`kv-bead ${isDone ? 'is-done' : ''}`}
                      >
                        {formatNum(resolvedLang, idx + 1)}
                      </button>
                    );
                  })}
                </nav>
              )}

              {/* ULTRA-CLEAN 3-PART KURAL PAGE */}
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,430px)_minmax(0,1fr)] gap-6 sm:gap-8 items-start">
                {/* PART 1: Illustration + Big Friendly Play Button */}
                <div className="kv-stage">
                  {hasPicture && (
                    <img
                      src={kural.infographic!}
                      alt={displayTitle}
                      className="w-full aspect-[4/5] object-cover rounded-kv-leaf"
                    />
                  )}
                  {hasAudio && audioTrack ? (
                    <KalvettuPlayer
                      audioTrack={audioTrack}
                      langCode={resolvedLang}
                      isPlaying={isPlaying}
                      currentTime={audioTime}
                      duration={audioDur}
                      slowMode={slowMode}
                      onTogglePlay={togglePlay}
                      onSeek={handleSeek}
                      onToggleSlow={() => setSlowMode((s) => !s)}
                    />
                  ) : (
                    <div className="p-4 rounded-kv-tile bg-karungal-raised text-on-karungal space-y-1">
                      <div className="kv-text-label">{t.readTogether}</div>
                      <p className="kv-text-caption text-on-karungal-soft">
                        {t.readTogetherHint}
                      </p>
                    </div>
                  )}
                </div>

                {/* PART 2 (Olai Chuvadi Tamil + Translated Couplet) & PART 3 (Short Story + Takeaway) */}
                <div className="space-y-5">
                  <h1 className="kv-text-display-m lg:kv-text-display-l text-mai">
                    {displayTitle}
                  </h1>

                  <KuralLeafTiles
                    kural={kural}
                    script={script}
                    langCode={resolvedLang}
                    onHearKural={hasAudio ? handleJumpToKuralAudio : undefined}
                  />

                  <section ref={storyCardRef} className="kv-card space-y-4" aria-label={t.story}>
                    <p className="kv-text-body-l text-mai max-w-[60ch]">
                      {storySentences.map((sentence, idx) => (
                        <React.Fragment key={idx}>
                          <span
                            className="kv-story-sentence"
                            onClick={() => {
                              if (!hasAudio || !audioTrack) return;
                              const storyEnd = audioTrack.kuralStart ?? (audioDur || 30) * 0.5;
                              const target = (idx / Math.max(1, storySentences.length)) * storyEnd;
                              handleSeek(target);
                            }}
                          >
                            {sentence}
                          </span>{' '}
                        </React.Fragment>
                      ))}
                    </p>

                    {script.m && (
                      <div className="p-4 rounded-kv-tile bg-manjal-wash text-mai space-y-1">
                        <p className="kv-text-body text-mai font-semibold">{script.m}</p>
                      </div>
                    )}
                  </section>

                  {/* Clean Next Story action */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setGrownUpsOpen(true)}
                      className="kv-btn"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>{t.makePoster}</span>
                    </button>

                    {kural.n < 1330 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (activeTopic) {
                            const idx = activeTopic.kurals.indexOf(kural.n);
                            if (idx >= 0 && idx < activeTopic.kurals.length - 1) {
                              jumpToKuralNum(activeTopic.kurals[idx + 1]);
                              return;
                            }
                          }
                          jumpToKuralNum(kural.n + 1);
                        }}
                        className="kv-btn kv-btn--primary"
                      >
                        <span>{t.nextKural}</span>
                        <ChevronRight className="w-5 h-5 kv-points" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          )}
        </main>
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
          localStorage.removeItem('kural_progress');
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
