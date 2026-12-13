import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  Globe,
  Headphones,
  Landmark,
  Pause,
  Play,
  Repeat,
  ScrollText,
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
import { HeritageCanvas } from './components/HeritageCanvas';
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
      <div className="min-h-screen flex items-center justify-center bg-[#FBF4E4] p-6">
        <div className="olai-card rounded-3xl px-8 py-6 text-center flex flex-col items-center gap-3">
          <KuralKiliEmblem className="w-16 h-16" />
          <div className="font-display text-xl font-bold text-[#221B16]">
            Opening Thirukkural for kids of all ages...
          </div>
        </div>
      </div>
    );
  }

  const availableLocaleCodes = Object.keys(kural.locales);
  const bookLabel =
    chapterData.book_number === 1
      ? 'Arathuppal · Book of Virtue'
      : chapterData.book_number === 2
        ? 'Porutpal · Book of Wealth & Polity'
        : 'Kamathuppal · Book of Love';

  return (
    <div className="relative min-h-screen text-[#221B16] pb-16">
      <HeritageCanvas />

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

      {/* Calm Sangam Heritage Top Navigation */}
      <div className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
        <header className="max-w-6xl mx-auto heritage-bar rounded-[1.5rem] px-3.5 sm:px-5 py-2.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <KuralKiliEmblem className="w-10 h-10 shrink-0" />
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-xl font-bold tracking-tight text-[#221B16] truncate">
                  Thirukkural for kids of all ages
                </h1>
                <div className="text-[11px] font-bold text-[#0E6B78] truncate">
                  Ancient Tamil Sangam Wisdom · 1,330 Kurals · 48 Languages
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#F3C969]/75 border border-[#D9B46A] text-xs font-extrabold text-[#221B16]">
                <Star className="w-3.5 h-3.5 fill-[#C4841D] text-[#8C4A1C]" />
                {stars}
              </span>

              {ageMode !== 'sprout' && (
                <button
                  onClick={() => setShareOpen(true)}
                  className="tactile-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#B8422B] text-[#FFFDF7] text-xs font-extrabold"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share
                </button>
              )}

              <button
                onClick={() => setDrawerOpen(true)}
                className="tactile-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0E6B78] text-[#FFFDF7] text-xs font-extrabold"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Olai Library
              </button>

              {installEvent && (
                <button
                  onClick={async () => {
                    await installEvent.prompt();
                    setInstallEvent(null);
                  }}
                  className="tactile-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F3C969] text-[#221B16] text-xs font-extrabold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Install
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pt-2 border-t border-[#E5D1A7]">
            {/* Genuine Age-Adaptive Switcher */}
            <div className="inline-grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#F4E6C8] border border-[#E2CA99]">
              <button
                onClick={() => setAgeMode('sprout')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                  ageMode === 'sprout'
                    ? 'bg-[#0E6B78] text-white shadow-sm'
                    : 'text-[#5C4938] hover:text-[#221B16]'
                }`}
              >
                <Sprout className="w-3.5 h-3.5" />
                Sprout (2–4)
              </button>
              <button
                onClick={() => setAgeMode('explorer')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                  ageMode === 'explorer'
                    ? 'bg-[#F3C969] text-[#221B16] shadow-sm'
                    : 'text-[#5C4938] hover:text-[#221B16]'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                Explorer (5–8)
              </button>
              <button
                onClick={() => setAgeMode('creator')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                  ageMode === 'creator'
                    ? 'bg-[#B8422B] text-white shadow-sm'
                    : 'text-[#5C4938] hover:text-[#221B16]'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                Creator (9–12)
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
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border transition-colors ${
                        activeKuralNum === fj.k
                          ? 'bg-[#221B16] text-[#F7E0A3] border-[#221B16]'
                          : 'bg-[#FFFDF7] text-[#5C4938] border-[#DFC690] hover:border-[#0E6B78]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {fj.label}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center gap-1.5 pl-2 border-l border-[#DFC690] shrink-0">
                <Globe className="w-4 h-4 text-[#0E6B78]" />
                <select
                  value={resolvedLang}
                  onChange={(e) => setActiveLang(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#DFC690] text-xs font-extrabold text-[#221B16] focus:outline-none focus:border-[#0E6B78]"
                >
                  {availableLocaleCodes.map((code) => {
                    const m = manifest.locales.find((x) => x.code === code);
                    const hasMp3 = Boolean(kural.audio[code]);
                    return (
                      <option key={code} value={code}>
                        {m ? `${m.en} (${m.nat})` : code} {hasMp3 ? '· Audio' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
          </div>
        </header>
      </div>

      {/* Main Storybook Stage */}
      <main className="max-w-6xl mx-auto px-3 sm:px-6 pt-5 space-y-5">
        {/* Chapter & Kural Ribbon (hidden in Sprout mode for zero visual clutter) */}
        {ageMode !== 'sprout' && (
          <div className="olai-card rounded-3xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => stepKural(-1)}
                disabled={activeKuralNum <= 1}
                className="tactile-btn p-2 rounded-2xl bg-[#FFF9EB] border border-[#DFC690] disabled:opacity-40 shrink-0"
                aria-label="Previous Kural"
              >
                <ChevronLeft className="w-5 h-5 text-[#221B16]" />
              </button>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#0E6B78] truncate">
                  {bookLabel} · Ch {chapterData.chapter_number}: {chapterData.chapter_tamil} ({chapterData.chapter_english})
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#221B16] truncate">
                  Kural #{kural.n} — {kural.t}
                </h2>
              </div>
              <button
                onClick={() => stepKural(1)}
                disabled={activeKuralNum >= 1330}
                className="tactile-btn p-2 rounded-2xl bg-[#FFF9EB] border border-[#DFC690] disabled:opacity-40 shrink-0"
                aria-label="Next Kural"
              >
                <ChevronRight className="w-5 h-5 text-[#221B16]" />
              </button>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto">
              {chapterData.kurals.map((item) => (
                <button
                  key={item.n}
                  onClick={() => setActiveKuralNum(item.n)}
                  className={`w-8 h-8 rounded-xl text-xs font-extrabold transition-colors shrink-0 ${
                    item.n === activeKuralNum
                      ? 'bg-[#B8422B] text-[#FFFDF7] border border-[#8E2F1D]'
                      : 'bg-[#FFF9EB] text-[#5C4938] border border-[#DFC690] hover:border-[#0E6B78]'
                  }`}
                >
                  {item.n}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* AGE MODE 1: SPROUT (2–4) — Calm, tactile picture-book view */}
        {ageMode === 'sprout' && (
          <div className="max-w-lg mx-auto flex flex-col items-center gap-5 pt-2">
            <LivingInfographic
              kural={kural}
              script={script}
              localeLabel={localeMeta?.nat || resolvedLang}
              isRtl={isRtl}
              isKuralMoment={isInKuralSegment}
              compact
              onJumpToKuralAudio={handleJumpToKural}
            />

            <div className="olai-card rounded-full px-5 py-3 flex items-center gap-4">
              <button
                onClick={() => stepKural(-1)}
                disabled={activeKuralNum <= 1}
                className="tactile-btn w-12 h-12 rounded-full bg-[#FFF9EB] border-2 border-[#DFC690] flex items-center justify-center disabled:opacity-40"
                aria-label="Previous Story"
              >
                <ChevronLeft className="w-6 h-6 text-[#221B16]" />
              </button>

              <button
                onClick={togglePlay}
                disabled={!audioTrack}
                className="tactile-btn w-16 h-16 rounded-full bg-[#B8422B] text-white flex items-center justify-center shadow-lg disabled:opacity-45"
                aria-label="Play or Pause Story"
              >
                {isPlaying ? <Pause className="w-8 h-8" /> : <Play className="w-8 h-8 ml-1" />}
              </button>

              <button
                onClick={() => stepKural(1)}
                disabled={activeKuralNum >= 1330}
                className="tactile-btn w-12 h-12 rounded-full bg-[#FFF9EB] border-2 border-[#DFC690] flex items-center justify-center disabled:opacity-40"
                aria-label="Next Story"
              >
                <ChevronRight className="w-6 h-6 text-[#221B16]" />
              </button>
            </div>

            <div className="text-center space-y-1 px-4">
              <div className="font-display text-base font-bold text-[#221B16]">
                {audioTrack
                  ? isPlaying
                    ? 'Listening Together'
                    : 'Tap the big red button to hear the story'
                  : 'Tap #1, #11, #24, or #30 above to hear audio'}
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0E6B78]">
                <Repeat className="w-3.5 h-3.5" />
                Gentle Auto-Loop active for little listeners
              </div>
            </div>
          </div>
        )}

        {/* AGE MODE 2: EXPLORER (5–8) — Focused Sangam Storybook Reading Stage */}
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

              {/* Illuminated Story & 3-Step Meaning Scroll */}
              <div className="olai-card rounded-3xl p-5 space-y-4" dir={isRtl ? 'rtl' : 'ltr'}>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#0E6B78]">
                    <Sparkles className="w-4 h-4 text-[#C4841D]" />
                    Storybook Meaning Scroll
                  </span>
                  <button
                    onClick={() => setShareOpen(true)}
                    className="text-xs font-extrabold text-[#B8422B] hover:underline"
                  >
                    Export 9:16 Poster →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl p-3.5 bg-[#FFF9EB] border border-[#E5CE9A] space-y-2">
                    <SunburstMedallion className="w-9 h-9" />
                    <div className="text-xs font-extrabold text-[#8C4A1C] uppercase">1. The Spark</div>
                    <p className="text-xs font-bold text-[#221B16] leading-relaxed">“{script.h}”</p>
                  </div>
                  <div className="rounded-2xl p-3.5 bg-[#F1F8F9] border border-[#B8D8DD] space-y-2">
                    <WisdomLampMedallion className="w-9 h-9" />
                    <div className="text-xs font-extrabold text-[#0E6B78] uppercase">2. The Wisdom</div>
                    <p className="text-xs font-semibold text-[#221B16] leading-relaxed">{script.m}</p>
                  </div>
                  <div className="rounded-2xl p-3.5 bg-[#FDF4F0] border border-[#E8C2B5] space-y-2">
                    <LotusMedallion className="w-9 h-9" />
                    <div className="text-xs font-extrabold text-[#B8422B] uppercase">3. Takeaway</div>
                    <p className="text-xs font-bold text-[#221B16] leading-relaxed">{script.c}</p>
                  </div>
                </div>

                <div className="rounded-2xl p-4 bg-[#FFFDF7] border border-[#E5D1A7] space-y-1.5">
                  <div className="text-xs font-extrabold text-[#8C5A1B] uppercase">Full Storybook Tale</div>
                  <p className="text-sm leading-relaxed text-[#382C23] font-medium">{script.s}</p>
                </div>
              </div>

              {/* Synced Story Captions */}
              {script.caps.length > 0 && (
                <div className="olai-card rounded-3xl p-5 space-y-2.5" dir={isRtl ? 'rtl' : 'ltr'}>
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#0E6B78]">
                    <ScrollText className="w-4 h-4" />
                    Read-Along Timeline (Highlights with Audio)
                  </div>
                  <div className="space-y-1.5">
                    {script.caps.map(([ts, cap], i) => {
                      const active = isPlaying && i === activeSceneIndex;
                      return (
                        <div
                          key={i}
                          className={`flex items-start gap-2.5 px-3.5 py-2 rounded-2xl border text-xs transition-colors ${
                            active
                              ? 'bg-[#F3C969]/45 border-[#C4841D] font-extrabold text-[#221B16]'
                              : 'bg-[#FFF9EB]/80 border-[#EAD8B2] font-semibold text-[#4A3B2E]'
                          }`}
                        >
                          <span className="font-mono font-bold text-[#0E6B78] shrink-0">{ts}</span>
                          <span>{cap}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quick Star Challenge */}
              <div className="olai-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#B8422B]">
                    <Award className="w-4 h-4" />
                    Quick Star Challenge
                  </span>
                  <span className="text-xs font-bold text-[#6E5A46]">Pick the right chapter for +1 Star</span>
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
                      className={`tactile-btn inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl text-xs font-extrabold border-2 ${
                        quizChoice === idx
                          ? idx === 0
                            ? 'bg-[#0E6B78] border-[#094D57] text-white'
                            : 'bg-[#B8422B] border-[#8E2F1D] text-white'
                          : 'bg-[#FFF9EB] border-[#E5CE9A] text-[#221B16]'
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

        {/* AGE MODE 3: CREATOR (9–12) — Sangam Heritage Context + Video Remix Studio */}
        {ageMode === 'creator' && (
          <div className="space-y-5">
            <div className="olai-plaque rounded-3xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#221B16] text-[#F3C969] flex items-center justify-center shrink-0">
                  <Landmark className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#8C4A1C]">
                    Sangam Tamil Heritage · 2,000+ Years Old
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-[#382C23] leading-relaxed">
                    Composed by poet-philosopher <strong>Thiruvalluvar</strong> in classical <em>Kural Venpa</em> meter
                    (4 metrical feet on line 1, 3 on line 2), etched onto dried palm leaves (<em>Olai Chuvadi</em>) and
                    passed down across generations. Record your own reflection below to share with family!
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShareOpen(true)}
                className="tactile-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#B8422B] text-white text-xs font-extrabold shrink-0"
              >
                <Share2 className="w-3.5 h-3.5" />
                Parent Share Hub
              </button>
            </div>

            <RemixStudio kural={kural} script={script} audioTrack={audioTrack} rtl={isRtl} />
          </div>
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

      {/* Slide-Over "Olai Library" Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-[#221B16]/50 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-[#FBF4E4] h-full flex flex-col border-l-4 border-[#D9B46A] shadow-2xl">
            <div className="p-4 border-b border-[#E5D1A7] flex items-center justify-between bg-[#FFFDF7]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#221B16]">Olai Library · 133 Chapters</h2>
                <p className="text-xs text-[#6E5A46]">1,330 Kurals across Aram, Porul &amp; Inbam</p>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-xl bg-[#FFF9EB] border border-[#DFC690]"
                aria-label="Close Olai Library"
              >
                <X className="w-4 h-4 text-[#221B16]" />
              </button>
            </div>

            <div className="p-3 space-y-2 border-b border-[#E5D1A7]">
              <div className="relative">
                <Search className="w-4 h-4 text-[#8C5A1B] absolute left-3 top-2.5" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chapter name or number..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#DFC690] text-xs font-medium focus:outline-none focus:border-[#0E6B78]"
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
                        ? 'bg-[#0E6B78] text-white'
                        : 'bg-[#FFFDF7] text-[#5C4938] border border-[#DFC690]'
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
                  className={`w-full text-left p-3 rounded-2xl border transition-colors ${
                    c.ch === activeChapter
                      ? 'bg-[#F3C969]/40 border-[#B8422B]'
                      : 'bg-[#FFFDF7] border-[#E5D1A7] hover:border-[#0E6B78]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#0E6B78]">
                      Ch {c.ch} · Kurals {c.kStart}–{c.kEnd}
                    </span>
                    <div className="flex items-center gap-1">
                      {c.hasInfographic && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#F3C969] text-[#221B16] text-[10px] font-extrabold">
                          Art
                        </span>
                      )}
                      {c.audioCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#0E6B78] text-white text-[10px] font-extrabold">
                          <Headphones className="w-2.5 h-2.5" />
                          Audio
                        </span>
                      )}
                      <span className="text-[10px] font-mono font-bold text-[#6E5A46]">{c.localesReady}L</span>
                    </div>
                  </div>
                  <div className="font-tamil text-sm font-bold text-[#221B16] mt-0.5">{c.ta}</div>
                  <div className="text-xs text-[#5C4938]">{c.en}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
