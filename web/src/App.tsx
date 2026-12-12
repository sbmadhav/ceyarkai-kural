import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  Film,
  Globe,
  Headphones,
  Layers,
  Pause,
  Play,
  Repeat,
  Search,
  Share2,
  Sparkles,
  Sprout,
  Star,
  Video,
  X,
} from 'lucide-react';
import type { AgeMode, ChapterData, KuralItem, PwaManifest } from './types';
import {
  ElephantWisdomIcon,
  GoldenBlockIcon,
  KindnessCrownIcon,
  KuralKiliEmblem,
  LotusMedallion,
  RainNectarIcon,
  SunburstMedallion,
  WisdomLampMedallion,
} from './components/BrandIcons';
import { ThreeStage } from './components/ThreeStage';
import { LivingInfographic } from './components/LivingInfographic';
import { AudioPlayerDeck } from './components/AudioPlayerDeck';
import { RemixStudio } from './components/RemixStudio';
import { ShareCardModal } from './components/ShareCardModal';

const FLAGSHIP_QUICK_JUMPS = [
  { ch: 1, k: 1, label: '#1 Golden Block', icon: GoldenBlockIcon },
  { ch: 2, k: 11, label: '#11 Magic Rain', icon: RainNectarIcon },
  { ch: 3, k: 24, label: '#24 Five Elephants', icon: ElephantWisdomIcon },
  { ch: 3, k: 30, label: '#30 Kindest Crown', icon: KindnessCrownIcon },
];

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function getInitialParams() {
  const params = new URLSearchParams(window.location.search);
  const k = Number(params.get('kural'));
  const validK = Number.isInteger(k) && k >= 1 && k <= 1330 ? k : 1;
  const lang = params.get('lang') || 'en-US';
  return { kural: validK, chapter: Math.floor((validK - 1) / 10) + 1, lang };
}

export default function App() {
  const init = useMemo(getInitialParams, []);
  const [manifest, setManifest] = useState<PwaManifest | null>(null);
  const [chapterData, setChapterData] = useState<ChapterData | null>(null);
  const [activeChapter, setActiveChapter] = useState<number>(init.chapter);
  const [activeKuralNum, setActiveKuralNum] = useState<number>(init.kural);
  const [ageMode, setAgeMode] = useState<AgeMode>('explorer');
  const [activeLang, setActiveLang] = useState<string>(init.lang);

  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [shareOpen, setShareOpen] = useState<boolean>(false);
  const [bookFilter, setBookFilter] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [stars, setStars] = useState<number>(() => Number(localStorage.getItem('kural_stars') || '5'));

  const [fxEnabled, setFxEnabled] = useState<boolean>(true);
  const [webglSupported, setWebglSupported] = useState<boolean>(true);

  const [loop, setLoop] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioTime, setAudioTime] = useState<number>(0);
  const [audioDur, setAudioDur] = useState<number>(0);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetch('/data/manifest.json')
      .then((r) => r.json())
      .then((m: PwaManifest) => setManifest(m))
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

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('kural', String(activeKuralNum));
    url.searchParams.set('lang', activeLang);
    window.history.replaceState({}, '', url.toString());
  }, [activeKuralNum, activeLang]);

  useEffect(() => {
    localStorage.setItem('kural_stars', String(stars));
  }, [stars]);

  const kural: KuralItem | null = useMemo(() => {
    if (!chapterData) return null;
    return chapterData.kurals.find((k) => k.n === activeKuralNum) || chapterData.kurals[0] || null;
  }, [chapterData, activeKuralNum]);

  const resolvedLang = useMemo(() => {
    if (!kural) return 'en-US';
    if (kural.locales[activeLang]) return activeLang;
    if (kural.locales['en-US']) return 'en-US';
    return Object.keys(kural.locales)[0] || 'en-US';
  }, [kural, activeLang]);

  const script = kural?.locales[resolvedLang] || null;
  const localeMeta = manifest?.locales.find((l) => l.code === resolvedLang);
  const isRtl = Boolean(localeMeta?.rtl);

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
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.muted = muted;
    }
  }, [playbackRate, muted]);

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

  const handleSeek = (t: number) => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = Math.max(0, Math.min(audioDur || 999, t));
    setAudioTime(audioRef.current.currentTime);
  };

  const handleSkip = (delta: number) => handleSeek(audioTime + delta);

  const handleJumpToKural = () => {
    if (!audioRef.current || !audioTrack) return;
    const target = audioTrack.kuralStart ?? 0;
    audioRef.current.currentTime = target;
    setAudioTime(target);
    audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
  };

  const cycleSpeed = () => {
    setPlaybackRate((r) => (r === 1 ? 1.25 : r === 1.25 ? 0.75 : 1));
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

  const isInKuralSegment = Boolean(
    audioTrack?.kuralStart != null &&
      audioTrack?.kuralEnd != null &&
      audioTime >= audioTrack.kuralStart &&
      audioTime <= audioTrack.kuralEnd
  );

  const activeSceneIndex = useMemo(() => {
    if (!script || script.caps.length === 0 || !audioDur) return -1;
    const ratio = audioTime / audioDur;
    return Math.min(script.caps.length - 1, Math.floor(ratio * script.caps.length));
  }, [script, audioTime, audioDur]);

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
        <div className="storybook-card rounded-3xl px-8 py-6 text-center flex flex-col items-center gap-3">
          <KuralKiliEmblem className="w-16 h-16 animate-float-slow" />
          <div className="font-display text-xl font-bold text-slate-900">
            Loading Thirukkural for kids of all ages...
          </div>
        </div>
      </div>
    );
  }

  const availableLocaleCodes = Object.keys(kural.locales);

  return (
    <div className="relative min-h-screen text-slate-900 pb-16">
      <ThreeStage
        palette={kural.pal}
        isPlaying={isPlaying}
        isKuralMoment={isInKuralSegment}
        enabled={fxEnabled}
        onWebGLStatus={setWebglSupported}
      />

      {audioTrack && (
        <audio
          ref={audioRef}
          src={audioTrack.url}
          loop={loop || ageMode === 'sprout'}
          onTimeUpdate={(e) => setAudioTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setAudioDur(e.currentTarget.duration)}
          onEnded={() => {
            if (!(loop || ageMode === 'sprout')) {
              setIsPlaying(false);
              setStars((s) => s + 1);
            }
          }}
        />
      )}

      {/* Floating Glass Top Navigation */}
      <div className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
        <header className="max-w-6xl mx-auto glass-panel rounded-[1.75rem] px-3.5 sm:px-5 py-2.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <KuralKiliEmblem className="w-11 h-11 shrink-0 drop-shadow-sm" />
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-xl font-bold tracking-tight text-slate-900 truncate">
                  Thirukkural for kids of all ages
                </h1>
                <div className="text-[11px] font-bold text-[#118AB2] truncate">
                  1,330 Kurals · 48 Languages · Living Infographics
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                onClick={() => setFxEnabled((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-extrabold border transition-colors ${
                  fxEnabled && webglSupported
                    ? 'bg-[#118AB2]/12 border-[#118AB2]/35 text-[#118AB2]'
                    : 'bg-white/80 border-[#EED7A1] text-slate-600'
                }`}
                title="Toggle Three.js WebGL 3D scene vs CSS fallback"
              >
                {fxEnabled && webglSupported ? <Box className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
                {fxEnabled && webglSupported ? '3D WebGL' : '2D Fallback'}
              </button>

              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FFD166] text-xs font-extrabold text-slate-900 shadow-sm">
                <Star className="w-3.5 h-3.5 fill-amber-600 text-amber-700" />
                {stars}
              </span>

              <button
                onClick={() => setShareOpen(true)}
                className="bouncy-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EF476F] text-white text-xs font-extrabold"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share
              </button>

              <button
                onClick={() => setDrawerOpen(true)}
                className="bouncy-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#118AB2] text-white text-xs font-extrabold"
              >
                <BookOpen className="w-3.5 h-3.5" />
                133 Chapters
              </button>

              {installEvent && (
                <button
                  onClick={async () => {
                    await installEvent.prompt();
                    setInstallEvent(null);
                  }}
                  className="bouncy-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#06D6A0] text-slate-900 text-xs font-extrabold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Install
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pt-1.5 border-t border-[#F3D99B]/70">
            <div className="inline-grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#F6EBD0]/85 border border-[#EED7A1]">
              <button
                onClick={() => setAgeMode('sprout')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                  ageMode === 'sprout' ? 'bg-[#06D6A0] text-slate-900 shadow' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sprout className="w-3.5 h-3.5" />
                Sprout (2–4)
              </button>
              <button
                onClick={() => setAgeMode('explorer')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                  ageMode === 'explorer' ? 'bg-[#FFD166] text-slate-900 shadow' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                Explorer (5–8)
              </button>
              <button
                onClick={() => setAgeMode('creator')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                  ageMode === 'creator' ? 'bg-[#EF476F] text-white shadow' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                Remix Studio (9–12)
              </button>
            </div>

            <div className="flex items-center justify-between lg:justify-end gap-2 overflow-x-auto whitespace-nowrap">
              <div className="flex items-center gap-1.5">
                {FLAGSHIP_QUICK_JUMPS.map((fj) => {
                  const Icon = fj.icon;
                  return (
                    <button
                      key={fj.k}
                      onClick={() => jumpToKural(fj.ch, fj.k)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border transition-all ${
                        activeKuralNum === fj.k
                          ? 'bg-[#118AB2] text-white border-[#118AB2] shadow-sm'
                          : 'bg-white/90 text-slate-700 border-[#EED7A1] hover:border-[#118AB2]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {fj.label}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center gap-1.5 pl-2 border-l border-[#EED7A1] shrink-0">
                <Globe className="w-4 h-4 text-[#118AB2]" />
                <select
                  value={resolvedLang}
                  onChange={(e) => setActiveLang(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-[#EED7A1] text-xs font-extrabold text-slate-800 focus:outline-none focus:border-[#118AB2]"
                >
                  {availableLocaleCodes.map((code) => {
                    const m = manifest.locales.find((x) => x.code === code);
                    const hasMp3 = Boolean(kural.audio[code]);
                    return (
                      <option key={code} value={code}>
                        {m ? `${m.en} (${m.nat})` : code} {hasMp3 ? '[Audio]' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
          </div>
        </header>
      </div>

      {/* Main Stage */}
      <main className="max-w-6xl mx-auto px-3 sm:px-6 pt-5 space-y-5">
        <div className="glass-panel rounded-3xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => stepKural(-1)}
              disabled={activeKuralNum <= 1}
              className="bouncy-btn p-2 rounded-2xl bg-white border border-[#EED7A1] disabled:opacity-40 shrink-0"
              aria-label="Previous Kural"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#118AB2] truncate">
                Chapter {chapterData.chapter_number} · {chapterData.chapter_tamil} ({chapterData.chapter_english})
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 truncate">
                Kural #{kural.n} — {kural.t}
              </h2>
            </div>
            <button
              onClick={() => stepKural(1)}
              disabled={activeKuralNum >= 1330}
              className="bouncy-btn p-2 rounded-2xl bg-white border border-[#EED7A1] disabled:opacity-40 shrink-0"
              aria-label="Next Kural"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto">
            {chapterData.kurals.map((item) => (
              <button
                key={item.n}
                onClick={() => setActiveKuralNum(item.n)}
                className={`w-8 h-8 rounded-xl text-xs font-extrabold transition-all shrink-0 ${
                  item.n === activeKuralNum
                    ? 'bg-[#FFD166] text-slate-900 border-2 border-amber-500 scale-105'
                    : 'bg-white/85 text-slate-600 border border-[#EED7A1] hover:border-[#118AB2]'
                }`}
              >
                {item.n}
              </button>
            ))}
          </div>
        </div>

        {/* AGE MODE 1: SPROUT (2–4) */}
        {ageMode === 'sprout' && (
          <div className="flex flex-col items-center gap-4">
            <LivingInfographic
              kural={kural}
              script={script}
              localeLabel={localeMeta?.nat || resolvedLang}
              isRtl={isRtl}
              isKuralMoment={isInKuralSegment}
              compact
              onJumpToKuralAudio={handleJumpToKural}
            />
            <div className="glass-panel rounded-full px-5 py-3 flex items-center gap-4">
              <button
                onClick={togglePlay}
                disabled={!audioTrack}
                className="bouncy-btn w-16 h-16 rounded-full bg-[#EF476F] text-white flex items-center justify-center shadow-xl disabled:opacity-45"
                aria-label="Play or Pause Story"
              >
                {isPlaying ? <Pause className="w-8 h-8" /> : <Play className="w-8 h-8 ml-1" />}
              </button>
              <div className="space-y-0.5">
                <div className="font-display text-base font-bold text-slate-900">
                  {audioTrack ? (isPlaying ? 'Listening Together' : 'Tap to Play Story') : 'Select #1, #11, #24, or #30 for Audio'}
                </div>
                <button
                  onClick={() => setLoop((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[#118AB2]"
                >
                  <Repeat className="w-3.5 h-3.5" />
                  Auto-Loop Active for Sprout Mode
                </button>
              </div>
            </div>
          </div>
        )}

        {/* AGE MODE 2: EXPLORER (5–8) */}
        {ageMode === 'explorer' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-36 space-y-3">
              <LivingInfographic
                kural={kural}
                script={script}
                localeLabel={localeMeta?.nat || resolvedLang}
                isRtl={isRtl}
                isKuralMoment={isInKuralSegment}
                onJumpToKuralAudio={handleJumpToKural}
              />
            </div>

            <div className="lg:col-span-7 space-y-4">
              <AudioPlayerDeck
                audioTrack={audioTrack}
                audioTrackLang={audioTrackLang}
                isPlaying={isPlaying}
                currentTime={audioTime}
                duration={audioDur}
                playbackRate={playbackRate}
                muted={muted}
                loop={loop}
                isKuralMoment={isInKuralSegment}
                onTogglePlay={togglePlay}
                onSeek={handleSeek}
                onSkip={handleSkip}
                onCycleSpeed={cycleSpeed}
                onToggleMute={() => setMuted((m) => !m)}
                onToggleLoop={() => setLoop((l) => !l)}
                onJumpToKural={handleJumpToKural}
              />

              {/* Visual 3-Step Meaning Breakdown with Custom Vector Medallions */}
              <div className="storybook-card rounded-3xl p-5 space-y-4" dir={isRtl ? 'rtl' : 'ltr'}>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#118AB2]">
                    <Sparkles className="w-4 h-4 text-[#FFB703]" />
                    Visual Meaning Breakdown
                  </span>
                  <button
                    onClick={() => setShareOpen(true)}
                    className="text-xs font-extrabold text-[#EF476F] hover:underline"
                  >
                    Export 9:16 Poster →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl p-3.5 bg-[#FFF8E7] border-2 border-[#FFD166] space-y-2">
                    <SunburstMedallion className="w-9 h-9" />
                    <div className="text-xs font-extrabold text-amber-800 uppercase">1. The Spark</div>
                    <p className="text-xs font-bold text-slate-800 leading-relaxed">“{script.h}”</p>
                  </div>
                  <div className="rounded-2xl p-3.5 bg-[#EFF8FB] border-2 border-[#118AB2]/35 space-y-2">
                    <WisdomLampMedallion className="w-9 h-9" />
                    <div className="text-xs font-extrabold text-[#118AB2] uppercase">2. The Secret</div>
                    <p className="text-xs font-semibold text-slate-800 leading-relaxed">{script.m}</p>
                  </div>
                  <div className="rounded-2xl p-3.5 bg-[#ECFDF5] border-2 border-[#06D6A0] space-y-2">
                    <LotusMedallion className="w-9 h-9" />
                    <div className="text-xs font-extrabold text-emerald-800 uppercase">3. Superpower</div>
                    <p className="text-xs font-bold text-slate-800 leading-relaxed">{script.c}</p>
                  </div>
                </div>

                <div className="rounded-2xl p-4 bg-white border border-[#F3E3BE] space-y-1.5">
                  <div className="text-xs font-extrabold text-slate-500 uppercase">Full Storybook Tale</div>
                  <p className="text-sm leading-relaxed text-slate-700 font-medium">{script.s}</p>
                </div>
              </div>

              {/* Synced 7-Scene Karaoke Captions */}
              {script.caps.length > 0 && (
                <div className="storybook-card rounded-3xl p-5 space-y-2.5" dir={isRtl ? 'rtl' : 'ltr'}>
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#118AB2]">
                    <Film className="w-4 h-4" />
                    7-Scene Karaoke Timeline (Highlights Live with Audio)
                  </div>
                  <div className="space-y-1.5">
                    {script.caps.map(([ts, cap], i) => {
                      const active = isPlaying && i === activeSceneIndex;
                      return (
                        <div
                          key={i}
                          className={`flex items-start gap-2.5 px-3.5 py-2 rounded-2xl border text-xs transition-all ${
                            active
                              ? 'bg-[#FFD166]/45 border-amber-500 font-extrabold scale-[1.01]'
                              : 'bg-[#FFF8E7]/75 border-[#F3E3BE] font-semibold text-slate-700'
                          }`}
                        >
                          <span className="font-mono font-bold text-[#118AB2] shrink-0">{ts}</span>
                          <span>{cap}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Star Mini-Quiz */}
              <div className="storybook-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#EF476F]">
                    <Award className="w-4 h-4" />
                    Quick Star Challenge
                  </span>
                  <span className="text-xs font-bold text-slate-500">Pick the right chapter for +1 Star</span>
                </div>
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
                      className={`bouncy-btn inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl text-xs font-extrabold border-2 ${
                        quizChoice === idx
                          ? idx === 0
                            ? 'bg-[#06D6A0] border-emerald-600 text-slate-900'
                            : 'bg-[#EF476F] border-rose-700 text-white'
                          : 'bg-[#FFF8E7] border-[#F3E3BE] text-slate-800'
                      }`}
                    >
                      <span>{opt}</span>
                      {quizChoice === idx && (idx === 0 ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* AGE MODE 3: CREATOR (9–12) */}
        {ageMode === 'creator' && (
          <RemixStudio kural={kural} script={script} audioTrack={audioTrack} rtl={isRtl} />
        )}
      </main>

      <ShareCardModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        kural={kural}
        script={script}
        langCode={resolvedLang}
        onOpenRemixStudio={() => setAgeMode('creator')}
      />

      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-md bg-[#FFF8E7] h-full flex flex-col border-l-4 border-[#FFD166] shadow-2xl">
            <div className="p-4 border-b-2 border-[#F3E3BE] flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">All 133 Chapters (1,330 Kurals)</h2>
                <p className="text-xs text-slate-600">Jump to any chapter in Aram, Porul, or Inbam</p>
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
                      ? 'bg-[#FFD166]/45 border-[#118AB2]'
                      : 'bg-white border-[#F3E3BE] hover:border-[#118AB2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#118AB2]">
                      Ch {c.ch} · Kurals {c.kStart}–{c.kEnd}
                    </span>
                    <div className="flex items-center gap-1">
                      {c.hasInfographic && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FFD166] text-[10px] font-extrabold">
                          <Film className="w-2.5 h-2.5" />
                          Living
                        </span>
                      )}
                      {c.audioCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#06D6A0] text-[10px] font-extrabold">
                          <Headphones className="w-2.5 h-2.5" />
                          MP3
                        </span>
                      )}
                      <span className="text-[10px] font-mono font-bold text-slate-500">{c.localesReady}L</span>
                    </div>
                  </div>
                  <div className="font-tamil text-sm font-extrabold text-slate-900 mt-0.5">{c.ta}</div>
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
