import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Globe, Lock } from 'lucide-react';
import type { AgeMode, ChapterData, KuralItem, PwaManifest } from './types';
import { BookMarkIcon } from './components/BookMarkIcon';
import { KalvettuGround } from './components/KalvettuGround';
import { SplashScreen } from './components/SplashScreen';
import { LanguageSheet } from './components/LanguageSheet';
import { GrownUpsSheet } from './components/GrownUpsSheet';
import { LibraryDrawer } from './components/LibraryDrawer';
import { KalvettuPlayer } from './components/KalvettuPlayer';
import { KuralLeafTiles } from './components/KuralLeafTiles';
import { ListenView } from './components/ListenView';
import { MakeView } from './components/MakeView';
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
  const [activeChapter, setActiveChapter] = useState<number>(init.chapter);
  const [activeKuralNum, setActiveKuralNum] = useState<number>(init.kural);
  const [mode, setMode] = useState<AgeMode>(init.mode);
  const [activeLang, setActiveLang] = useState<string>(init.lang);
  const [bedtime, setBedtime] = useState<boolean>(false);
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('splash') === '1' || window.location.pathname === '/welcome') return true;
    return localStorage.getItem('kural_splash_seen_v2') !== '1';
  });

  const [libraryOpen, setLibraryOpen] = useState<boolean>(false);
  const [langSheetOpen, setLangSheetOpen] = useState<boolean>(false);
  const [grownUpsOpen, setGrownUpsOpen] = useState<boolean>(false);
  const [holdPct, setHoldPct] = useState<number>(0);

  const [completedKurals, setCompletedKurals] = useState<number[]>(loadCompletedKurals);
  const [slowMode, setSlowMode] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioTime, setAudioTime] = useState<number>(0);
  const [audioDur, setAudioDur] = useState<number>(0);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const holdTimerRef = useRef<number | null>(null);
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

  // Handle browser Back / Forward navigation across Kural URLs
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
    setQuizChoice(null);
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

  const jumpToKural = (ch: number, kNum: number) => {
    const nextPath = buildKuralPath(kNum, activeLang, mode);
    if (`${window.location.pathname}${window.location.search}` !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setActiveChapter(ch);
    setActiveKuralNum(kNum);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const jumpToKuralNum = (kNum: number) => {
    const clamped = Math.max(1, Math.min(1330, kNum));
    const ch = Math.floor((clamped - 1) / 10) + 1;
    jumpToKural(ch, clamped);
  };

  const handleModeChange = (nextMode: AgeMode) => {
    if (nextMode === 'listen' && narratedKuralsForLang.length > 0 && !narratedKuralsForLang.includes(activeKuralNum)) {
      jumpToKuralNum(narratedKuralsForLang[0]);
    }
    setMode(nextMode);
  };

  // 2-second press-and-hold for Grown-ups (Section 6.2)
  const startGrownUpsHold = () => {
    if (holdTimerRef.current) window.clearInterval(holdTimerRef.current);
    const started = Date.now();
    setHoldPct(5);
    holdTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - started;
      const pct = Math.min(100, Math.round((elapsed / 2000) * 100));
      setHoldPct(pct);
      if (elapsed >= 2000) {
        if (holdTimerRef.current) window.clearInterval(holdTimerRef.current);
        holdTimerRef.current = null;
        setHoldPct(0);
        setGrownUpsOpen(true);
      }
    }, 50);
  };

  const cancelGrownUpsHold = () => {
    if (holdTimerRef.current) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldPct(0);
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
  const canListen = narratedKuralsForLang.length > 0;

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

      {/* Kalvettu Granite App Bar (solid foreground, no age text next to tabs) */}
      <header className="kv-bar">
        <a
          href={buildKuralPath(1, resolvedLang)}
          onClick={(e) => {
            e.preventDefault();
            jumpToKural(1, 1);
          }}
          className="kv-bar__brand"
        >
          <BookMarkIcon className="w-8 h-6" />
          <span>{t.brandShort}</span>
        </a>

        <nav className="kv-switch" aria-label="Mode">
          {canListen && (
            <button
              type="button"
              aria-pressed={mode === 'listen'}
              onClick={() => handleModeChange('listen')}
            >
              <span>{t.modeListen}</span>
            </button>
          )}
          <button
            type="button"
            aria-pressed={mode === 'read'}
            onClick={() => handleModeChange('read')}
          >
            <span>{t.modeRead}</span>
          </button>
          <button
            type="button"
            aria-pressed={mode === 'make'}
            onClick={() => handleModeChange('make')}
          >
            <span>{t.modeMake}</span>
          </button>
        </nav>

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

          <span className="kv-text-caption text-on-karungal-soft px-2">
            {formatNum(resolvedLang, completedKurals.length)} {t.kuralsDone}
          </span>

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
            onPointerDown={startGrownUpsHold}
            onPointerUp={cancelGrownUpsHold}
            onPointerLeave={cancelGrownUpsHold}
            onPointerCancel={cancelGrownUpsHold}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setGrownUpsOpen(true);
              }
            }}
            title={t.holdGrownUps}
            aria-label={t.holdGrownUps}
            className="kv-btn kv-hold-btn"
          >
            {holdPct > 0 && (
              <span className="kv-hold-btn__fill" style={{ inlineSize: `${holdPct}%` }} />
            )}
            <Lock className="w-4 h-4" />
            <span>{t.grownUps}</span>
          </button>
        </div>
      </header>
      <div className="kv-plinth kv-plinth--stone" />

      {/* MODE 1: LISTEN (ages 2 to 4) */}
      {mode === 'listen' && (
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
      )}

      {/* MODE 2: READ & MODE 3: MAKE */}
      {mode !== 'listen' && (
        <main className="kv-foreground w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6 flex-1">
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
              {/* Solid Opaque Title + Garland Plate (never transparent over background) */}
              <div className="kv-card space-y-4">
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setLibraryOpen(true)}
                    className="kv-btn kv-btn--quiet p-0 min-h-[44px] kv-text-caption text-mai-soft"
                  >
                    {bookName} · {t.chapter} {formatNum(resolvedLang, chapterData.chapter_number)} · {localizedChapterName} · {t.kural} {formatNum(resolvedLang, kural.n)}
                  </button>
                  <h1 className="kv-text-display-m lg:kv-text-display-l text-mai">
                    {displayTitle}
                  </h1>
                </div>

                {/* 10-bead Chapter Garland Pager */}
                <nav className="kv-garland" aria-label={t.chapter}>
                  {chapterData.kurals.map((item) => {
                    const isCurrent = item.n === kural.n;
                    const isDone = completedSet.has(item.n);
                    return (
                      <a
                        key={item.n}
                        href={buildKuralPath(item.n, resolvedLang, 'read')}
                        onClick={(e) => {
                          e.preventDefault();
                          jumpToKural(activeChapter, item.n);
                        }}
                        aria-current={isCurrent ? 'page' : undefined}
                        aria-label={`${t.kural} ${formatNum(resolvedLang, item.n)}`}
                        className={`kv-bead ${isDone ? 'is-done' : ''}`}
                      >
                        {formatNum(resolvedLang, item.n)}
                      </a>
                    );
                  })}
                </nav>
              </div>

              {/* 2-Column Read Stage (1024px+): Start 480px (Stage + Your turn), End fluid (Words, Story, What it means, Actions) */}
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)] gap-8 items-start">
                {/* Start Column: Stage (or Slab for text-only) + Your turn */}
                <div className="space-y-6">
                  {hasPicture || hasAudio ? (
                    <div className="space-y-2">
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
                          <div className="p-4 rounded-kv-tile bg-karungal-raised text-on-karungal space-y-2">
                            <div className="kv-text-label">{t.readTogether}</div>
                            <p className="kv-text-caption text-on-karungal-soft">
                              {t.readTogetherHint}
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="kv-plinth" />
                    </div>
                  ) : (
                    /* Text-first default: Granite Slab + Plinth + Read this one together */
                    <div className="space-y-3">
                      <div className="kv-slab">
                        <span className="kv-slab__label">
                          {t.kural} {formatNum(resolvedLang, kural.n)} · {localizedChapterName}
                        </span>
                        <p className="kv-verse" lang="ta" dir="ltr">
                          {kural.l1}
                          <br />
                          {kural.l2}
                        </p>
                      </div>
                      <div className="kv-plinth" />
                      <div className="kv-card space-y-2">
                        <div className="kv-text-label text-mai">{t.readTogether}</div>
                        <p className="kv-text-caption text-mai-soft">{t.readTogetherHint}</p>
                        <button
                          type="button"
                          onClick={() => storyCardRef.current?.scrollIntoView({ behavior: 'smooth' })}
                          className="kv-btn kv-btn--quiet"
                        >
                          {t.story}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Your turn (1 question, 3 localized chapter options, clear text feedback) */}
                  <section className="kv-card space-y-4" aria-label={t.yourTurn}>
                    <h2 className="kv-text-title text-mai">{t.yourTurn}</h2>
                    <p className="kv-text-body text-mai-soft">{t.yourTurnPrompt}</p>
                    <div className="flex flex-col gap-2">
                      {[
                        localizedChapterName,
                        chapterData.chapter_number === 1
                          ? localizedChapterTitles?.[1] || 'The Blessing of Rain'
                          : localizedChapterTitles?.[0] || 'The Praise of God',
                        chapterData.chapter_number === 3
                          ? localizedChapterTitles?.[4] || 'Domestic Life'
                          : localizedChapterTitles?.[2] || 'The Greatness of Ascetics',
                      ].map((opt, idx) => {
                        const chosen = quizChoice === idx;
                        const correct = idx === 0;
                        return (
                          <button
                            key={`${idx}-${opt}`}
                            type="button"
                            onClick={() => {
                              setQuizChoice(idx);
                              if (correct) markCompleted(kural.n);
                            }}
                            className={`min-h-[48px] px-4 py-2 rounded-kv-tile border-2 text-start kv-text-body ${
                              chosen
                                ? correct
                                  ? 'bg-manjal-wash border-mai text-mai'
                                  : 'bg-kaavi border-kaavi text-on-kaavi'
                                : 'bg-olai border-line-strong text-mai hover:bg-olai-deep'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {quizChoice !== null && (
                      <p className="kv-text-body text-mai" role="status">
                        {quizChoice === 0 ? t.correctFeedback : t.wrongFeedback}
                      </p>
                    )}
                  </section>
                </div>

                {/* End Column: Word tiles -> Story -> What it means -> Actions */}
                <div className="space-y-6">
                  <KuralLeafTiles
                    kural={kural}
                    script={script}
                    langCode={resolvedLang}
                    onHearKural={hasAudio ? handleJumpToKuralAudio : undefined}
                  />

                  {/* Story comes BEFORE What it means */}
                  <section ref={storyCardRef} className="kv-card space-y-3" aria-label={t.story}>
                    <h2 className="kv-text-title text-mai">{displayTitle}</h2>
                    <p className="kv-text-body-l text-mai max-w-[65ch]">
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
                  </section>

                  {/* What it means (placed BELOW the story) */}
                  <section className="kv-card space-y-3" aria-label={t.whatItMeans}>
                    <h2 className="kv-text-title text-mai">{t.whatItMeans}</h2>
                    <p className="kv-text-display-m text-mai">{script.c}</p>
                    <p className="kv-text-body-l text-mai-soft max-w-[65ch]">{script.m}</p>
                  </section>

                  {/* Actions */}
                  <div className="kv-card flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setGrownUpsOpen(true)}
                      className="kv-btn"
                    >
                      {t.makePoster}
                    </button>

                    {kural.n < 1330 && (
                      <button
                        type="button"
                        onClick={() => jumpToKuralNum(kural.n + 1)}
                        className="kv-btn kv-btn--primary"
                      >
                        <span>
                          {t.nextKural} {formatNum(resolvedLang, kural.n + 1)}
                        </span>
                        <ChevronRight className="w-5 h-5 kv-points" />
                      </button>
                    )}
                  </div>

                  {/* Mobile previous/next bar */}
                  <div className="kv-card flex items-center justify-between gap-2 lg:hidden">
                    {kural.n > 1 ? (
                      <button
                        type="button"
                        onClick={() => jumpToKuralNum(kural.n - 1)}
                        className="kv-btn"
                      >
                        <ChevronLeft className="w-4 h-4 kv-points" />
                        <span>{t.prevKural}</span>
                      </button>
                    ) : (
                      <span />
                    )}

                    {kural.n < 1330 && (
                      <button
                        type="button"
                        onClick={() => jumpToKuralNum(kural.n + 1)}
                        className="kv-btn"
                      >
                        <span>{formatNum(resolvedLang, kural.n + 1)}</span>
                        <ChevronRight className="w-4 h-4 kv-points" />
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
