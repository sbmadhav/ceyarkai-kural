import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  Globe,
  Pause,
  Play,
  Repeat,
  Search,
  Sparkles,
  Sprout,
  Star,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import type { AgeMode, ChapterData, KuralItem, PwaManifest } from './types';
import { RemixStudio } from './components/RemixStudio';

const FLAGSHIP_QUICK_JUMPS = [
  { ch: 1, k: 1, label: '✨ #1 Golden First Block', emoji: '🧱' },
  { ch: 2, k: 11, label: '🌧️ #11 Magic Rain Potion', emoji: '💧' },
  { ch: 3, k: 24, label: '🐘 #24 Five Baby Elephants', emoji: '🌱' },
  { ch: 3, k: 30, label: '👑 #30 The Kindest Crown', emoji: '🪷' },
];

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function App() {
  const [manifest, setManifest] = useState<PwaManifest | null>(null);
  const [chapterData, setChapterData] = useState<ChapterData | null>(null);
  const [activeChapter, setActiveChapter] = useState<number>(1);
  const [activeKuralNum, setActiveKuralNum] = useState<number>(1);
  const [ageMode, setAgeMode] = useState<AgeMode>('explorer');
  const [activeLang, setActiveLang] = useState<string>('en-US');
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [bookFilter, setBookFilter] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [stars, setStars] = useState<number>(() => Number(localStorage.getItem('kural_stars') || '3'));
  const [autoLoop, setAutoLoop] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioTime, setAudioTime] = useState<number>(0);
  const [audioDur, setAudioDur] = useState<number>(0);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Load manifest
  useEffect(() => {
    fetch('/data/manifest.json')
      .then((r) => r.json())
      .then((m: PwaManifest) => setManifest(m))
      .catch(console.error);
  }, []);

  // Capture PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Lazy-load active chapter JSON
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

  // Persist stars
  useEffect(() => {
    localStorage.setItem('kural_stars', String(stars));
  }, [stars]);

  const kural: KuralItem | null = useMemo(() => {
    if (!chapterData) return null;
    return chapterData.kurals.find((k) => k.n === activeKuralNum) || chapterData.kurals[0] || null;
  }, [chapterData, activeKuralNum]);

  // Pick best available locale for current kural
  const resolvedLang = useMemo(() => {
    if (!kural) return 'en-US';
    if (kural.locales[activeLang]) return activeLang;
    if (kural.locales['en-US']) return 'en-US';
    return Object.keys(kural.locales)[0] || 'en-US';
  }, [kural, activeLang]);

  const script = kural?.locales[resolvedLang] || null;
  const localeMeta = manifest?.locales.find((l) => l.code === resolvedLang);
  const isRtl = Boolean(localeMeta?.rtl);

  // Resolve real Chirp 3: HD MP3 audio track (prefer selected language, fallback to en-US or ta-IN if available)
  const audioTrack = useMemo(() => {
    if (!kural) return null;
    return (
      kural.audio[resolvedLang] ||
      kural.audio['en-US'] ||
      kural.audio['ta-IN'] ||
      Object.values(kural.audio)[0] ||
      null
    );
  }, [kural, resolvedLang]);

  const audioTrackLang = useMemo(() => {
    if (!kural || !audioTrack) return null;
    return Object.entries(kural.audio).find(([, v]) => v.url === audioTrack.url)?.[0] || null;
  }, [kural, audioTrack]);

  // Reset audio when switching Kural or track
  useEffect(() => {
    setIsPlaying(false);
    setAudioTime(0);
    setQuizChoice(null);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [activeKuralNum, audioTrack?.url]);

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

  const jumpToKural = (ch: number, kNum: number) => {
    setActiveChapter(ch);
    setActiveKuralNum(kNum);
    setDrawerOpen(false);
  };

  const stepKural = (delta: number) => {
    const next = Math.max(1, Math.min(1330, activeKuralNum + delta));
    const nextCh = Math.floor((next - 1) / 10) + 1;
    setActiveChapter(nextCh);
    setActiveKuralNum(next);
  };

  const handleInstall = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    setInstallEvent(null);
  };

  const isInKuralSegment = Boolean(
    audioTrack?.kuralStart != null &&
      audioTrack?.kuralEnd != null &&
      audioTime >= audioTrack.kuralStart &&
      audioTime <= audioTrack.kuralEnd
  );

  const filteredChapters = useMemo(() => {
    if (!manifest) return [];
    const q = searchQuery.trim().toLowerCase();
    return manifest.chapters.filter((c) => {
      if (bookFilter !== 0 && c.book !== bookFilter) return false;
      if (!q) return true;
      return `chapter ${c.ch} ${c.en} ${c.ta} ${c.kStart}-${c.kEnd}`.toLowerCase().includes(q);
    });
  }, [manifest, bookFilter, searchQuery]);

  if (!manifest || !chapterData || !kural || !script) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFF8E7] p-6">
        <div className="storybook-card rounded-3xl px-8 py-6 text-center space-y-2">
          <div className="text-4xl animate-bounce">🦜</div>
          <div className="text-lg font-extrabold text-slate-900">Opening Thirukkural for kids of all ages...</div>
        </div>
      </div>
    );
  }

  const availableLocaleCodes = Object.keys(kural.locales);

  return (
    <div className="min-h-screen bg-[#FFF8E7] text-slate-900 pb-14">
      {audioTrack && (
        <audio
          ref={audioRef}
          src={audioTrack.url}
          loop={ageMode === 'sprout' && autoLoop}
          onTimeUpdate={(e) => setAudioTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setAudioDur(e.currentTarget.duration)}
          onEnded={() => {
            if (!(ageMode === 'sprout' && autoLoop)) {
              setIsPlaying(false);
              setStars((s) => s + 1);
            }
          }}
        />
      )}

      {/* Top Arcade Header */}
      <header className="sticky top-0 z-30 bg-[#FFF8E7]/95 backdrop-blur border-b-2 border-[#F3E3BE]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#FFD166] border-2 border-[#EAB308] flex items-center justify-center text-2xl shadow-sm shrink-0">
              🦜
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 truncate">
                Thirukkural for kids of all ages
              </h1>
              <p className="text-xs font-semibold text-[#118AB2] truncate">
                1,330 Kurals · 133 Chapters · 48 Chirp 3: HD Languages
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFD166] text-xs font-extrabold text-slate-900 border border-[#EAB308]">
              <Star className="w-3.5 h-3.5 fill-amber-600 text-amber-700" />
              {stars} Stars
            </span>

            <button
              onClick={() => setDrawerOpen(true)}
              className="bouncy-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#118AB2] text-white text-xs font-bold"
            >
              <BookOpen className="w-3.5 h-3.5" />
              All 133 Chapters
            </button>

            {installEvent && (
              <button
                onClick={handleInstall}
                className="bouncy-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#06D6A0] text-slate-900 text-xs font-extrabold"
              >
                <Download className="w-3.5 h-3.5" />
                Install App
              </button>
            )}
          </div>
        </div>

        {/* 1-Tap Age Mode Switcher + Flagship Quick Jumps */}
        <div className="max-w-6xl mx-auto px-3 sm:px-6 pb-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="inline-grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#F6EBD0] border border-[#EED7A1]">
            <button
              onClick={() => setAgeMode('sprout')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold transition-all ${
                ageMode === 'sprout'
                  ? 'bg-[#06D6A0] text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sprout className="w-4 h-4" />
              Sprout (2–4)
            </button>
            <button
              onClick={() => setAgeMode('explorer')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold transition-all ${
                ageMode === 'explorer'
                  ? 'bg-[#FFD166] text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Compass className="w-4 h-4" />
              Explorer (5–8)
            </button>
            <button
              onClick={() => setAgeMode('creator')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold transition-all ${
                ageMode === 'creator'
                  ? 'bg-[#EF476F] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Video className="w-4 h-4" />
              Creator Remix (9–12)
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
            <span className="text-xs font-bold text-slate-500 mr-1">Art + Audio:</span>
            {FLAGSHIP_QUICK_JUMPS.map((fj) => (
              <button
                key={fj.k}
                onClick={() => jumpToKural(fj.ch, fj.k)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                  activeKuralNum === fj.k
                    ? 'bg-[#118AB2] text-white border-[#118AB2]'
                    : 'bg-white text-slate-700 border-[#EED7A1] hover:border-[#118AB2]'
                }`}
              >
                {fj.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-3 sm:px-6 pt-5 space-y-5">
        {/* Kural Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => stepKural(-1)}
              disabled={activeKuralNum <= 1}
              className="bouncy-btn p-2 rounded-2xl bg-white border-2 border-[#F3E3BE] disabled:opacity-40"
              aria-label="Previous Kural"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="text-xs font-bold text-[#118AB2]">
                Chapter {chapterData.chapter_number}: {chapterData.chapter_tamil} ({chapterData.chapter_english})
              </div>
              <div className="text-base sm:text-lg font-extrabold text-slate-900">
                Kural #{kural.n} — {kural.t}
              </div>
            </div>
            <button
              onClick={() => stepKural(1)}
              disabled={activeKuralNum >= 1330}
              className="bouncy-btn p-2 rounded-2xl bg-white border-2 border-[#F3E3BE] disabled:opacity-40"
              aria-label="Next Kural"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Language Selector */}
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#118AB2]" />
            <select
              value={resolvedLang}
              onChange={(e) => setActiveLang(e.target.value)}
              className="px-3 py-2 rounded-2xl bg-white border-2 border-[#F3E3BE] text-xs font-bold text-slate-800 focus:outline-none focus:border-[#118AB2]"
            >
              {availableLocaleCodes.map((code) => {
                const m = manifest.locales.find((x) => x.code === code);
                const hasMp3 = Boolean(kural.audio[code]);
                return (
                  <option key={code} value={code}>
                    {m ? `${m.en} (${m.nat})` : code} {hasMp3 ? '🔊' : ''}
                  </option>
                );
              })}
            </select>
            <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-[#F6EBD0] text-slate-700 font-bold">
              {availableLocaleCodes.length}/48 langs
            </span>
          </div>
        </div>

        {/* AGE MODE 1: SPROUT (2–4) — Giant Picture + Huge Play Button */}
        {ageMode === 'sprout' && (
          <div className="flex flex-col items-center">
            <div className="relative w-full max-w-[400px] aspect-[9/16] rounded-[2.5rem] overflow-hidden border-4 border-[#FFD166] shadow-2xl flex flex-col justify-between bg-gradient-to-b from-[#FFD166] to-[#118AB2]">
              {kural.infographic ? (
                <img
                  src={kural.infographic}
                  alt={kural.t}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center"
                  style={{
                    background: `linear-gradient(160deg, ${kural.pal[0]}, ${kural.pal[1] || '#118AB2'})`,
                  }}
                >
                  <div className="text-7xl mb-4">🦜✨</div>
                  <div className="text-xl font-extrabold text-white drop-shadow">{kural.t}</div>
                </div>
              )}

              <div className="relative z-10 p-4 flex items-center justify-between">
                <span className="px-4 py-1.5 rounded-full bg-[#FFF8E7]/95 text-sm font-extrabold shadow">
                  🦜 Kural #{kural.n}
                </span>
                <button
                  onClick={() => setAutoLoop((v) => !v)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-extrabold shadow ${
                    autoLoop ? 'bg-[#06D6A0] text-slate-900' : 'bg-white/90 text-slate-600'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  {autoLoop ? 'Loop ON' : 'Loop OFF'}
                </button>
              </div>

              <div className="relative z-10 p-5 flex flex-col items-center gap-3">
                <div
                  className={`w-full rounded-3xl p-4 text-center shadow-lg border-2 transition-all ${
                    isInKuralSegment
                      ? 'bg-[#FFD166] border-white scale-105'
                      : 'bg-[#FFF8E7]/95 border-[#F3E3BE]'
                  }`}
                >
                  <div className="text-base font-extrabold text-slate-900 leading-relaxed">
                    {kural.l1}
                    <br />
                    {kural.l2}
                  </div>
                </div>

                <button
                  onClick={togglePlay}
                  disabled={!audioTrack}
                  className="bouncy-btn w-20 h-20 rounded-full bg-[#EF476F] text-white flex items-center justify-center shadow-xl disabled:opacity-50"
                  aria-label="Play or Pause Story Audio"
                >
                  {isPlaying ? <Pause className="w-9 h-9" /> : <Play className="w-9 h-9 ml-1" />}
                </button>

                <span className="px-4 py-1 rounded-full bg-[#FFF8E7]/95 text-xs font-extrabold text-slate-800 shadow">
                  {audioTrack
                    ? isPlaying
                      ? `🔊 Playing Chirp 3: HD (${audioTrackLang})...`
                      : 'Tap Big Pink Button to Listen!'
                    : 'Tap #1, #11, #24, or #30 above for Live Audio!'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* AGE MODE 2: EXPLORER (5–8) — Live Nano Banana Infographic + Karaoke + Quiz */}
        {ageMode === 'explorer' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: 9:16 Visual Infographic Card with Live Localized Overlay */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <div className="relative w-full max-w-[380px] aspect-[9/16] rounded-[2.25rem] overflow-hidden border-4 border-[#FFD166] shadow-xl flex flex-col justify-between bg-[#FFF8E7]">
                {kural.infographic ? (
                  <img
                    src={kural.infographic}
                    alt={kural.t}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center"
                    style={{
                      background: `linear-gradient(155deg, ${kural.pal[0]}, ${kural.pal[1] || '#118AB2'})`,
                    }}
                  >
                    <Sparkles className="w-14 h-14 text-white/90 mb-3" />
                    <div className="text-lg font-extrabold text-white drop-shadow">{kural.t}</div>
                    <div className="mt-2 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-bold">
                      Nano Banana Infographic Queued
                    </div>
                  </div>
                )}

                {/* Top Golden Olai Chuvadi Scroll Overlay */}
                <div className="relative z-10 p-3.5">
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 text-center shadow-lg border-2 transition-all ${
                      isInKuralSegment
                        ? 'bg-[#FFD166] border-white scale-[1.02]'
                        : 'bg-[#FFF8E7]/94 border-[#F3E3BE]'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 mb-0.5">
                      {isInKuralSegment ? '✨ RECITING TAMIL KURAL NOW ✨' : `Olai Chuvadi · Kural #${kural.n}`}
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 leading-snug">
                      {kural.l1}
                      <br />
                      {kural.l2}
                    </div>
                    <div className="text-[11px] font-mono text-slate-600 mt-1 truncate">
                      {script.p || kural.syl}
                    </div>
                  </div>
                </div>

                {/* Bottom Live Audio + Localized Meaning Bar */}
                <div className="relative z-10 p-3.5 space-y-2" dir={isRtl ? 'rtl' : 'ltr'}>
                  <div className="rounded-2xl p-3 bg-[#FFF8E7]/95 border-2 border-[#F3E3BE] shadow-lg space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#118AB2] truncate">
                        {localeMeta?.nat || resolvedLang} · {kural.dur}s
                      </span>
                      <button
                        onClick={togglePlay}
                        disabled={!audioTrack}
                        className="bouncy-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#EF476F] text-white disabled:opacity-45"
                      >
                        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        {audioTrack ? (isPlaying ? 'Pause' : 'Play Audio') : 'No MP3 Yet'}
                      </button>
                    </div>
                    {audioTrack && audioDur > 0 && (
                      <div className="h-1.5 rounded-full bg-[#F3E3BE] overflow-hidden">
                        <div
                          className="h-full bg-[#118AB2] transition-all"
                          style={{ width: `${Math.min(100, (audioTime / audioDur) * 100)}%` }}
                        />
                      </div>
                    )}
                    <p className="text-xs font-bold text-slate-800 leading-snug">{script.c}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Story, Meaning, 7-Scene Timeline & Mini Quiz */}
            <div className="lg:col-span-7 space-y-4" dir={isRtl ? 'rtl' : 'ltr'}>
              <div className="storybook-card rounded-3xl p-5 space-y-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFD166] text-xs font-extrabold text-slate-900">
                  🎬 0:00–0:03 Hook
                </div>
                <p className="text-base font-extrabold text-slate-900">“{script.h}”</p>
                <p className="text-sm leading-relaxed text-slate-700">{script.s}</p>
              </div>

              <div className="storybook-card rounded-3xl p-5 space-y-2.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#06D6A0] text-xs font-extrabold text-slate-900">
                  💡 Kid-Friendly Meaning
                </div>
                <p className="text-sm leading-relaxed text-slate-800">{script.m}</p>
              </div>

              {/* Mini Quiz */}
              <div className="storybook-card rounded-3xl p-5 space-y-3" dir="ltr">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wide text-[#EF476F]">
                    🎯 Quick Star Challenge
                  </span>
                  <span className="text-xs font-bold text-slate-500">Earn +1 Star!</span>
                </div>
                <p className="text-sm font-bold text-slate-900">
                  Which chapter does Kural #{kural.n} belong to?
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    chapterData.chapter_english,
                    chapterData.chapter_number === 1 ? 'The Blessing of Rain' : 'The Praise of God',
                    chapterData.chapter_number === 3 ? 'Domestic Life' : 'The Greatness of Ascetics',
                  ].map((opt, idx) => (
                    <button
                      key={opt}
                      onClick={() => {
                        if (quizChoice === null && idx === 0) setStars((s) => s + 1);
                        setQuizChoice(idx);
                      }}
                      className={`bouncy-btn py-2.5 px-3 rounded-2xl text-xs font-extrabold border-2 ${
                        quizChoice === idx
                          ? idx === 0
                            ? 'bg-[#06D6A0] border-emerald-600 text-slate-900'
                            : 'bg-[#EF476F] border-rose-700 text-white'
                          : 'bg-[#FFF8E7] border-[#F3E3BE] text-slate-800'
                      }`}
                    >
                      {opt} {quizChoice === idx ? (idx === 0 ? '✓ +1⭐' : '✗') : ''}
                    </button>
                  ))}
                </div>
              </div>

              {/* 7-Scene Captions Strip */}
              {script.caps.length > 0 && (
                <div className="storybook-card rounded-3xl p-5 space-y-2.5" dir={isRtl ? 'rtl' : 'ltr'}>
                  <div className="text-xs font-extrabold uppercase tracking-wide text-[#118AB2]">
                    🎞️ 7-Scene Storyboard Captions
                  </div>
                  <div className="space-y-1.5">
                    {script.caps.map(([ts, cap], i) => (
                      <div
                        key={i}
                        className="flex items-start gap-2.5 px-3 py-2 rounded-xl bg-[#FFF8E7] border border-[#F3E3BE] text-xs"
                      >
                        <span className="font-mono font-bold text-[#118AB2] shrink-0">{ts}</span>
                        <span className="font-medium text-slate-800">{cap}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* AGE MODE 3: CREATOR (9–12) — Working Client-Side Video Remix Studio */}
        {ageMode === 'creator' && (
          <RemixStudio kural={kural} script={script} audioTrack={audioTrack} rtl={isRtl} />
        )}
      </main>

      {/* All 133 Chapters / 1,330 Kurals Browser Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end">
          <div className="w-full max-w-md bg-[#FFF8E7] h-full flex flex-col border-l-4 border-[#FFD166] shadow-2xl">
            <div className="p-4 border-b-2 border-[#F3E3BE] flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">All 133 Chapters (1,330 Kurals)</h2>
                <p className="text-xs text-slate-600">Tap any chapter to jump right in</p>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-xl bg-white border border-[#F3E3BE]"
                aria-label="Close Chapter Drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 space-y-2 border-b border-[#F3E3BE]">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chapter name or number..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border-2 border-[#F3E3BE] text-xs font-medium focus:outline-none focus:border-[#118AB2]"
                />
              </div>
              <div className="grid grid-cols-4 gap-1">
                {[
                  [0, 'All 133'],
                  [1, 'Aram (38)'],
                  [2, 'Porul (70)'],
                  [3, 'Inbam (25)'],
                ].map(([num, lbl]) => (
                  <button
                    key={String(num)}
                    onClick={() => setBookFilter(Number(num))}
                    className={`py-1.5 rounded-lg text-[11px] font-extrabold ${
                      bookFilter === Number(num)
                        ? 'bg-[#118AB2] text-white'
                        : 'bg-white text-slate-600 border border-[#F3E3BE]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {filteredChapters.map((c) => (
                <button
                  key={c.ch}
                  onClick={() => jumpToKural(c.ch, c.kStart)}
                  className={`w-full text-left p-3 rounded-2xl border-2 transition-colors ${
                    c.ch === activeChapter
                      ? 'bg-[#FFD166]/40 border-[#118AB2]'
                      : 'bg-white border-[#F3E3BE] hover:border-[#118AB2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#118AB2]">
                      Ch {c.ch} · Kurals {c.kStart}–{c.kEnd}
                    </span>
                    <div className="flex items-center gap-1">
                      {c.hasInfographic && (
                        <span className="px-1.5 py-0.5 rounded bg-[#FFD166] text-[10px] font-extrabold">🎨 Art</span>
                      )}
                      {c.audioCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#06D6A0] text-[10px] font-extrabold">🔊 MP3</span>
                      )}
                      <span className="text-[10px] font-mono font-bold text-slate-500">
                        {c.localesReady}L
                      </span>
                    </div>
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 mt-0.5">{c.ta}</div>
                  <div className="text-xs text-slate-600">{c.en}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
