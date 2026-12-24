import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Download, Globe, Pause, Play, RotateCcw, Sun, Volume2 } from 'lucide-react';
import type { AgeMode, ChapterData, KuralAudioTrack, KuralItem, KuralLocaleScript } from '../types';
import { BookMarkIcon } from './BookMarkIcon';
import {
  AgalLampIcon,
  JasmineLikeIcon,
  KalvettuShareIcon,
  KolamExploreIcon,
  LotusSavedIcon,
  OlaiFeedIcon,
  StylusRemixIcon,
  ThreeBooksIcon,
  YaazhListenIcon,
} from './KalvettuIcons';
import { KuralLeafTiles } from './KuralLeafTiles';
import { VoiceModeToggle } from './VoiceModeToggle';
import {
  STARTER_TOPICS,
  artUrlForKural,
  findTopicForKural,
} from '../data/starterTopics';
import { cleanDisplayTitle, formatNum, getReelStrings, getUiStrings } from '../utils/i18n';
import type { VoiceMode } from '../utils/voiceMode';

export type AudioStatus = 'playing' | 'paused' | 'ended';

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5] as const;

interface ReelsFeedViewProps {
  kural: KuralItem;
  chapterData: ChapterData;
  localizedChapterName: string;
  script: KuralLocaleScript;
  audioTrack: KuralAudioTrack | null;
  langCode: string;
  localeNativeName: string;
  audioStatus: AudioStatus;
  autoplayBlocked: boolean;
  audioTime: number;
  audioDur: number;
  playbackRate: number;
  voiceMode: VoiceMode;
  bedtime: boolean;
  completedCount: number;
  likedKurals: number[];
  isSaved: boolean;
  savedCount: number;
  onToggleLike: (kuralNum: number) => void;
  onToggleSave: () => void;
  onTogglePlay: () => void;
  onSelectPlaybackRate: (rate: number) => void;
  onChangeVoiceMode: (mode: VoiceMode) => void;
  onToggleBedtime: () => void;
  onSeek: (sec: number) => void;
  onJumpToKuralNum: (kuralNum: number) => void;
  onOpenLanguage: () => void;
  onOpenLibrary: () => void;
  onOpenShare: () => void;
  onOpenSaved: () => void;
  onOpenMode: (mode: AgeMode) => void;
  canListen: boolean;
  isInstalled: boolean;
  onInstallApp: () => void;
}

export const ReelsFeedView: React.FC<ReelsFeedViewProps> = ({
  kural,
  chapterData,
  localizedChapterName,
  script,
  audioTrack,
  langCode,
  localeNativeName,
  audioStatus,
  autoplayBlocked,
  audioTime,
  audioDur,
  playbackRate,
  voiceMode,
  bedtime,
  completedCount,
  likedKurals,
  isSaved,
  savedCount,
  onToggleLike,
  onToggleSave,
  onTogglePlay,
  onSelectPlaybackRate,
  onChangeVoiceMode,
  onToggleBedtime,
  onSeek,
  onJumpToKuralNum,
  onOpenLanguage,
  onOpenLibrary,
  onOpenShare,
  onOpenSaved,
  onOpenMode,
  canListen,
  isInstalled,
  onInstallApp,
}) => {
  const t = getUiStrings(langCode);
  const rt = getReelStrings(langCode);
  const [expanded, setExpanded] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const lastTapRef = useRef<number>(0);
  const touchStartYRef = useRef<number | null>(null);
  const speedControlRef = useRef<HTMLDivElement | null>(null);

  const isLiked = likedKurals.includes(kural.n);
  const activeTopic = findTopicForKural(kural.n);
  const displayTitle = cleanDisplayTitle(script.t || kural.t);
  const translatedCouplet = (script.ct || script.c || '').trim();
  const totalDur = Math.max(1, audioDur || audioTrack?.dur || 32);
  const progressPct = Math.min(100, Math.max(0, (audioTime / totalDur) * 100));

  // Collapse inline story & speed menu when moving to a new Kural
  useEffect(() => {
    setExpanded(false);
    setSpeedMenuOpen(false);
  }, [kural.n]);

  // Close speed popover on outside tap or Escape key
  useEffect(() => {
    if (!speedMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (speedControlRef.current && !speedControlRef.current.contains(e.target as Node)) {
        setSpeedMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSpeedMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [speedMenuOpen]);

  // Step to previous/next Kural (stays inside Starter Topic if inside one, otherwise sequential)
  const stepKural = (delta: -1 | 1) => {
    if (activeTopic) {
      const idx = activeTopic.kurals.indexOf(kural.n);
      if (idx >= 0) {
        const nextIdx = idx + delta;
        if (nextIdx >= 0 && nextIdx < activeTopic.kurals.length) {
          onJumpToKuralNum(activeTopic.kurals[nextIdx]);
          return;
        }
      }
    }
    const next = Math.max(1, Math.min(1330, kural.n + delta));
    if (next !== kural.n) onJumpToKuralNum(next);
  };

  // Keyboard Up/Down navigation on Desktop
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        stepKural(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        stepKural(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleStageTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      if (!isLiked) onToggleLike(kural.n);
      setHeartBurst(true);
      window.setTimeout(() => setHeartBurst(false), 740);
    }
    lastTapRef.current = now;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartYRef.current == null || expanded) return;
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
    const diff = touchStartYRef.current - endY;
    touchStartYRef.current = null;
    if (Math.abs(diff) > 64) {
      stepKural(diff > 0 ? 1 : -1);
    }
  };

  const storyPreview =
    script.s.length > 68 ? `${script.s.slice(0, 68).trim()}...` : script.s;

  const badgeTopicTitle = activeTopic
    ? rt.topics[activeTopic.id] || localizedChapterName
    : localizedChapterName;

  const streakCount = Math.max(1, completedCount);

  return (
    <div className="kv-foreground min-h-dvh w-full bg-olai text-mai grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)_360px]">
      {/* 1. DESKTOP LEFT SIDEBAR (Instagram Web style, 100% Kalvettu tokens & logical properties) */}
      <aside className="hidden lg:flex flex-col justify-between p-4 bg-sangu border-e border-line sticky top-0 h-dvh">
        <div className="space-y-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onJumpToKuralNum(95)}
            className="flex items-center gap-3 px-2 pt-1 text-start cursor-pointer"
          >
            <span className="w-10 h-10 rounded-kv-tile bg-manjal text-on-manjal border-2 border-mai grid place-items-center shrink-0">
              <BookMarkIcon className="w-6 h-5" />
            </span>
            <span className="min-w-0">
              <span className="block kv-text-label text-mai">{t.brandShort}</span>
              <span className="inline-flex items-center gap-1.5 kv-text-caption text-kaavi font-semibold">
                <span className="kv-live-dot" />
                <span>{rt.liveBadge}</span>
              </span>
            </span>
          </button>

          {/* Primary Nav (Custom Kalvettu Heritage Icons) */}
          <nav className="space-y-1.5" aria-label={rt.navFeed}>
            <button
              type="button"
              onClick={() => onJumpToKuralNum(kural.n)}
              className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-kv-tile bg-manjal-wash text-mai kv-text-label cursor-pointer"
            >
              <OlaiFeedIcon className="w-5 h-5 shrink-0" />
              <span>{rt.forYou}</span>
            </button>

            <button
              type="button"
              onClick={onOpenLibrary}
              className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-kv-tile text-mai-soft hover:bg-olai-deep hover:text-mai kv-text-body cursor-pointer"
            >
              <KolamExploreIcon className="w-5 h-5 shrink-0" />
              <span>{rt.navExplore}</span>
            </button>

            <button
              type="button"
              onClick={onOpenLibrary}
              className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-kv-tile text-mai-soft hover:bg-olai-deep hover:text-mai kv-text-body cursor-pointer"
            >
              <ThreeBooksIcon className="w-5 h-5 shrink-0" />
              <span>{rt.allChapters}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenMode('make')}
              className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-kv-tile text-mai-soft hover:bg-olai-deep hover:text-mai kv-text-body cursor-pointer"
            >
              <StylusRemixIcon className="w-5 h-5 shrink-0" />
              <span>{rt.navCreate}</span>
            </button>

            {canListen && (
              <button
                type="button"
                onClick={() => onOpenMode('listen')}
                className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-kv-tile text-mai-soft hover:bg-olai-deep hover:text-mai kv-text-body cursor-pointer"
              >
                <YaazhListenIcon className="w-5 h-5 shrink-0" />
                <span>{rt.navListen}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSaved}
              className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-kv-tile text-mai-soft hover:bg-olai-deep hover:text-mai kv-text-body cursor-pointer"
            >
              <LotusSavedIcon className="w-5 h-5 shrink-0" filled={savedCount > 0} />
              <span>
                {rt.navSaved} · {formatNum(langCode, savedCount)}
              </span>
            </button>
          </nav>
        </div>

        {/* Bottom Controls: Install + Voice Mode + Language + Day/Night Lamp + Streak */}
        <div className="space-y-2 pt-3 border-t border-line">
          {!isInstalled && (
            <button
              type="button"
              onClick={onInstallApp}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 rounded-kv-tile bg-manjal text-on-manjal border-2 border-mai kv-text-caption font-semibold cursor-pointer shadow-lift"
              aria-label={rt.installApp}
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{rt.installApp}</span>
            </button>
          )}
          <VoiceModeToggle
            langCode={langCode}
            voiceMode={voiceMode}
            onChange={onChangeVoiceMode}
            variant="surface"
            fullWidth
          />
          <button
            type="button"
            onClick={onOpenLanguage}
            className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-kv-tile bg-olai border border-line-strong text-mai kv-text-caption font-semibold cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Globe className="w-4 h-4 text-venkalam" />
              <span>{localeNativeName}</span>
            </span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleBedtime}
              className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-kv-tile bg-olai border border-line text-mai kv-text-caption font-semibold cursor-pointer"
            >
              {bedtime ? <Sun className="w-4 h-4 text-manjal" /> : <AgalLampIcon className="w-4 h-4 text-venkalam" />}
              <span>{bedtime ? rt.dayTheme : rt.nightLabel}</span>
            </button>
            <div className="min-h-[44px] px-3 py-2 rounded-kv-tile bg-manjal-wash text-mai kv-text-caption font-semibold inline-flex items-center gap-1">
              <AgalLampIcon className="w-4 h-4 text-kaavi" />
              <span>{formatNum(langCode, streakCount)}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* 2. CENTER LIVE REEL STAGE (Full-screen 100dvh on Mobile, Centered 9:16 Stage + Stories Tray on Desktop) */}
      <main className="flex flex-col items-center justify-center lg:py-4 lg:px-4">
        {/* Desktop Stories Topic Rings */}
        <div className="hidden lg:flex w-full max-w-[460px] items-center gap-3 overflow-x-auto pb-3 kv-no-scrollbar">
          {STARTER_TOPICS.map((topic) => {
            const label = rt.topics[topic.id] || topic.titles['en-US'];
            const isCurrentTopic = activeTopic?.id === topic.id;
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => onJumpToKuralNum(topic.coverKural)}
                className="flex flex-col items-center gap-1 shrink-0 cursor-pointer"
              >
                <span className={`kv-reel-ring ${isCurrentTopic ? 'scale-105' : ''}`}>
                  <span className="kv-reel-ring__inner block">
                    <img
                      src={artUrlForKural(topic.coverKural)}
                      alt={label}
                      className="w-11 h-11 rounded-full object-cover block"
                    />
                  </span>
                </span>
                <span className={`kv-text-caption ${isCurrentTopic ? 'text-mai font-semibold' : 'text-mai-soft'}`}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>

        {/* 9:16 Live Reel Frame + Desktop Up/Down Steppers */}
        <div className="w-full lg:w-auto flex items-center justify-center gap-3">
          <div
            onClick={handleStageTap}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="kv-reel-stage w-full h-dvh lg:w-[390px] lg:h-[min(740px,calc(100dvh-120px))] lg:rounded-[28px] lg:border-2 lg:border-venkalam lg:shadow-lift flex flex-col justify-end"
          >
            {/* Full-bleed 9:16 R2 Artwork */}
            {kural.infographic && (
              <img
                src={kural.infographic}
                alt={displayTitle}
                className={`absolute inset-0 w-full h-full object-cover pointer-events-none transition-transform duration-500 ${
                  expanded ? 'scale-105 opacity-70' : 'scale-100 opacity-100'
                }`}
              />
            )}

            {/* Mobile Floating Top Bar + Stories Rings (merged right over the top gradient!) */}
            <div
              className="lg:hidden absolute inset-x-0 top-0 z-20 px-4 pt-3 pb-6 kv-reel-scrim-top"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="w-8 h-8 rounded-kv-tile bg-manjal text-on-manjal grid place-items-center shrink-0">
                    <BookMarkIcon className="w-5 h-4" />
                  </span>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                    <span className="kv-text-label text-on-karungal leading-tight break-words">{t.brandShort}</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-kv-bead kv-reel-hud kv-text-caption shrink-0">
                      <span className="kv-live-dot" />
                      <span>{rt.liveBadge}</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!isInstalled && (
                    <button
                      type="button"
                      onClick={onInstallApp}
                      className="kv-reel-hud w-9 h-9 rounded-full grid place-items-center cursor-pointer"
                      aria-label={rt.installApp}
                      title={rt.installApp}
                    >
                      <Download className="w-4 h-4 text-manjal" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenLanguage}
                    className="kv-reel-hud min-h-[36px] px-2.5 py-1 rounded-kv-bead kv-text-caption font-semibold inline-flex items-center gap-1 cursor-pointer"
                    aria-label={t.chooseLanguage}
                  >
                    <Globe className="w-3.5 h-3.5 text-manjal" />
                    <span>{localeNativeName}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleBedtime}
                    className="kv-reel-hud w-9 h-9 rounded-full grid place-items-center cursor-pointer"
                    aria-label={bedtime ? rt.dayTheme : rt.nightLabel}
                  >
                    {bedtime ? <Sun className="w-4 h-4 text-manjal" /> : <AgalLampIcon className="w-4 h-4 text-manjal" />}
                  </button>
                </div>
              </div>

              {langCode === 'en-US' && (
                <div className="mb-2.5 flex items-center justify-end">
                  <VoiceModeToggle
                    langCode={langCode}
                    voiceMode={voiceMode}
                    onChange={onChangeVoiceMode}
                    variant="hud"
                  />
                </div>
              )}

              {/* Mobile Stories Topic Rings */}
              <div className="flex items-center gap-3 overflow-x-auto pb-1 kv-no-scrollbar">
                {STARTER_TOPICS.map((topic) => {
                  const label = rt.topics[topic.id] || topic.titles['en-US'];
                  const isCurrentTopic = activeTopic?.id === topic.id;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => onJumpToKuralNum(topic.coverKural)}
                      className="flex flex-col items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <span className={`kv-reel-ring ${isCurrentTopic ? 'scale-105' : ''}`}>
                        <span className="kv-reel-ring__inner kv-reel-ring__inner--dark block">
                          <img
                            src={artUrlForKural(topic.coverKural)}
                            alt={label}
                            className="w-10 h-10 rounded-full object-cover block"
                          />
                        </span>
                      </span>
                      <span className="kv-text-caption text-on-karungal">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Autoplay-Blocked Floating Pill (vanishes immediately once playback starts) */}
            {audioTrack && autoplayBlocked && audioStatus !== 'playing' && (
              <div
                className="absolute inset-x-0 top-1/2 -translate-y-1/2 z-20 flex justify-center px-4 pointer-events-none"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="pointer-events-auto min-h-[44px] px-5 py-2.5 rounded-kv-bead bg-manjal text-on-manjal border-2 border-mai shadow-lift inline-flex items-center gap-2 kv-text-label cursor-pointer"
                  aria-label={t.playStory}
                >
                  <Volume2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>{t.playStory}</span>
                </button>
              </div>
            )}

            {/* Double-tap Jasmine Blossom Burst */}
            {heartBurst && (
              <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center">
                <JasmineLikeIcon className="w-24 h-24 text-manjal kv-heart-burst" filled />
              </div>
            )}

            {/* Bottom Gradient Scrim */}
            <div
              className={`pointer-events-none absolute inset-x-0 bottom-0 kv-reel-scrim-bottom transition-all duration-300 ${
                expanded ? 'h-[85%]' : 'h-[62%]'
              }`}
            />

            {/* Floating Action Rail (inline-end: Right in LTR, Left in RTL!) */}
            <div className="kv-reel-rail" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => onToggleLike(kural.n)}
                className="flex flex-col items-center gap-1 cursor-pointer"
                aria-label={rt.like}
                aria-pressed={isLiked}
              >
                <span className="w-11 h-11 rounded-full kv-reel-hud grid place-items-center">
                  <JasmineLikeIcon
                    className={`w-5 h-5 ${isLiked ? 'text-manjal' : 'text-on-karungal'}`}
                    filled={isLiked}
                  />
                </span>
                <span className="kv-text-caption text-on-karungal kv-reel-rail__label">{rt.like}</span>
              </button>

              <button
                type="button"
                onClick={onToggleSave}
                className="flex flex-col items-center gap-1 cursor-pointer"
                aria-label={isSaved ? rt.savedOffline : rt.save}
                aria-pressed={isSaved}
              >
                <span className="w-11 h-11 rounded-full kv-reel-hud grid place-items-center">
                  <LotusSavedIcon
                    className={`w-5 h-5 ${isSaved ? 'text-manjal' : 'text-on-karungal'}`}
                    filled={isSaved}
                  />
                </span>
                <span className="kv-text-caption text-on-karungal kv-reel-rail__label">
                  {isSaved ? rt.savedOffline : rt.save}
                </span>
              </button>

              {audioTrack && (
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                  aria-label={audioStatus === 'playing' ? t.pauseStory : t.playStory}
                >
                  <span
                    className={`w-11 h-11 rounded-full bg-manjal text-on-manjal shadow-lift grid place-items-center ${
                      autoplayBlocked && audioStatus !== 'playing'
                        ? 'animate-pulse ring-4 ring-manjal/50'
                        : ''
                    }`}
                  >
                    {audioStatus === 'playing' ? (
                      <Pause className="w-5 h-5" />
                    ) : audioStatus === 'ended' ? (
                      <RotateCcw className="w-5 h-5" />
                    ) : (
                      <Play className="w-5 h-5 fill-current" />
                    )}
                  </span>
                  <span className="kv-text-caption text-on-karungal kv-reel-rail__label">
                    {audioStatus === 'playing'
                      ? rt.playing
                      : audioStatus === 'ended'
                        ? rt.ended
                        : rt.paused}
                  </span>
                </button>
              )}

              {audioTrack && (
                <div ref={speedControlRef} className="relative flex flex-col items-center">
                  {speedMenuOpen && (
                    <div
                      role="radiogroup"
                      aria-label={rt.speed}
                      className="absolute end-full me-2 top-1/2 -translate-y-1/2 z-30 bg-karungal border border-karungal-line rounded-kv-bead p-1 shadow-lift"
                    >
                      <div dir="ltr" className="flex items-center gap-1">
                        {SPEED_OPTIONS.map((rate) => {
                          const active = playbackRate === rate;
                          return (
                            <button
                              key={rate}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => {
                                onSelectPlaybackRate(rate);
                                setSpeedMenuOpen(false);
                              }}
                              className={`min-h-[36px] px-2 py-1 rounded-kv-bead kv-text-caption font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                                active
                                  ? 'bg-manjal text-on-manjal'
                                  : 'text-on-karungal hover:bg-karungal-raised'
                              }`}
                            >
                              {rate}x
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setSpeedMenuOpen((open) => !open)}
                    aria-label={`${rt.speed} ${playbackRate}x`}
                    aria-expanded={speedMenuOpen}
                    aria-haspopup="true"
                    className="flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <span
                      dir="ltr"
                      className={`w-11 h-11 rounded-full grid place-items-center kv-text-caption font-semibold ${
                        speedMenuOpen || playbackRate !== 1
                          ? 'bg-manjal text-on-manjal'
                          : 'kv-reel-hud text-on-karungal'
                      }`}
                    >
                      {playbackRate}x
                    </span>
                    <span className="kv-text-caption text-on-karungal kv-reel-rail__label">{rt.speed}</span>
                  </button>
                </div>
              )}
            </div>

            {/* MERGED BOTTOM CAPTION INSIDE THE REEL (Tamil Couplet + Translation + Inline-Expanding Story!) */}
            <div className="kv-reel-caption-wrap space-y-2" onClick={(e) => e.stopPropagation()}>
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-kv-bead kv-reel-hud kv-text-caption text-manjal">
                <span>
                  {t.kural} {formatNum(langCode, kural.n)} · {badgeTopicTitle}
                </span>
              </div>

              <h1 className="kv-text-title text-on-karungal">{displayTitle}</h1>

              {/* Frosted Granite Couplet + Inline Expanding Story Card */}
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                className="w-full text-start rounded-kv-card kv-reel-hud p-3.5 space-y-2 cursor-pointer"
              >
                <p className="kv-text-body text-manjal font-semibold" dir="ltr" lang="ta">
                  {kural.l1}
                  <br />
                  {kural.l2}
                </p>

                {translatedCouplet && (
                  <p className="kv-text-caption text-on-karungal font-semibold">
                    {translatedCouplet}
                  </p>
                )}

                {expanded ? (
                  <div className="pt-2 border-t border-karungal-line space-y-2 max-h-[220px] overflow-y-auto">
                    <p className="kv-text-caption text-on-karungal">{script.s}</p>
                    {script.m && (
                      <p className="kv-text-caption text-manjal font-semibold">{script.m}</p>
                    )}
                    <div className="kv-text-caption text-manjal text-end font-semibold">
                      {rt.showLess}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-karungal-line kv-text-caption">
                    <span className="text-on-karungal-soft">{storyPreview}</span>
                    <span className="text-manjal font-semibold shrink-0">{rt.more}</span>
                  </div>
                )}
              </button>

              {/* Clickable Live Progress Bar */}
              {audioTrack && (
                <div
                  role="progressbar"
                  aria-valuenow={Math.round(progressPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                    onSeek(ratio * totalDur);
                  }}
                  className="kv-reel-progress cursor-pointer"
                >
                  <div className="kv-reel-progress__fill" style={{ inlineSize: `${progressPct}%` }} />
                </div>
              )}
            </div>
          </div>

          {/* Desktop Up / Down Reel Steppers */}
          <div className="hidden lg:flex flex-col gap-2">
            <button
              type="button"
              onClick={() => stepKural(-1)}
              disabled={kural.n <= 1 && !activeTopic}
              className="w-12 h-12 rounded-full bg-sangu border border-line-strong text-mai grid place-items-center shadow-lift cursor-pointer disabled:opacity-40"
              aria-label={t.prevKural}
            >
              <ChevronUp className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => stepKural(1)}
              disabled={kural.n >= 1330 && !activeTopic}
              className="w-12 h-12 rounded-full bg-sangu border border-line-strong text-mai grid place-items-center shadow-lift cursor-pointer disabled:opacity-40"
              aria-label={t.nextKural}
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>
        </div>
      </main>

      {/* 3. DESKTOP RIGHT LIVE COMPANION PANEL (Aged Olai Chuvadi + Translation + 30s Story) */}
      <aside className="hidden lg:flex flex-col justify-between gap-5 p-5 bg-sangu border-s border-line sticky top-0 h-dvh overflow-y-auto">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="px-3 py-1 rounded-kv-bead bg-manjal-wash text-mai kv-text-caption font-semibold">
              {t.chapter} {formatNum(langCode, chapterData.chapter_number)} · {t.kural}{' '}
              {formatNum(langCode, kural.n)}
            </span>
            <span className="kv-text-caption text-patina font-semibold">● {rt.synced}</span>
          </div>

          <h2 className="kv-text-title text-mai">{displayTitle}</h2>

          {/* Aged Olai Chuvadi + Translated Couplet + Optional Pronunciation */}
          <KuralLeafTiles
            kural={kural}
            script={script}
            langCode={langCode}
            onHearKural={audioTrack ? onTogglePlay : undefined}
          />

          {/* 30-Second Story + Takeaway */}
          <div className="kv-card space-y-3 p-4">
            <div className="kv-text-caption text-kaavi font-semibold">{rt.storyLabel}</div>
            <p className="kv-text-body text-mai">{script.s}</p>
            {script.m && (
              <div className="p-3 rounded-kv-tile bg-manjal-wash text-mai">
                <p className="kv-text-caption text-mai font-semibold">{script.m}</p>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Quick Actions */}
        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => onOpenMode('make')}
            className="kv-btn kv-btn--primary flex-1"
          >
            <StylusRemixIcon className="w-4 h-4" />
            <span>{rt.navCreate}</span>
          </button>
          <button type="button" onClick={onOpenShare} className="kv-btn">
            <KalvettuShareIcon className="w-4 h-4" />
            <span>{rt.share}</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
