import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronsUp, ChevronUp, Download, Globe, Pause, Play, RotateCcw, Sun, Volume2 } from 'lucide-react';
import type { AgeMode, ChapterData, KuralAudioTrack, KuralItem, KuralLocaleScript } from '../types';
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
  getAdjacentKuralNum,
} from '../data/starterTopics';
import { cleanDisplayTitle, formatNum, getReelStrings, getUiStrings } from '../utils/i18n';
import {
  buildSpokenTimeline,
  getActiveWordIndex,
  getSubtitleWindow,
  type TimedToken,
} from '../utils/subtitleSync';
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
  showInstallButton: boolean;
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
  showInstallButton,
  onInstallApp,
}) => {
  const t = getUiStrings(langCode);
  const rt = getReelStrings(langCode);
  const [expanded, setExpanded] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);
  const [likePop, setLikePop] = useState(false);
  const [savePop, setSavePop] = useState(false);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [slidePhase, setSlidePhase] = useState<'idle' | 'dragging' | 'snap' | 'exit-up' | 'exit-down'>('idle');
  const [enterDir, setEnterDir] = useState<'up' | 'down' | null>(null);
  const [loadedArtUrl, setLoadedArtUrl] = useState<string | null>(null);
  const [showSwipeHint, setShowSwipeHint] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('kural_swiped_once') !== '1';
    } catch {
      return true;
    }
  });
  const lastTapRef = useRef<number>(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const speedControlRef = useRef<HTMLDivElement | null>(null);
  const activeWordRef = useRef<HTMLSpanElement | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const lastWheelAtRef = useRef<number>(0);
  const pendingNavRef = useRef<{ targetNum: number; dir: 'up' | 'down' } | null>(null);

  const isLiked = likedKurals.includes(kural.n);
  const activeTopic = findTopicForKural(kural.n);
  const displayTitle = cleanDisplayTitle(script.t || kural.t);
  const translatedCouplet = (script.ct || script.c || '').trim();
  const totalDur = Math.max(1, audioDur || audioTrack?.dur || 32);
  const progressPct = Math.min(100, Math.max(0, (audioTime / totalDur) * 100));

  const timeline = useMemo(
    () => buildSpokenTimeline(kural, script, audioTrack, audioDur, langCode),
    [kural, script, audioTrack, audioDur, langCode]
  );

  const { segments, seg1Tokens, seg2Tokens, seg3Tokens } = timeline;
  const hasActivePlayback = Boolean(audioTrack) && (audioStatus === 'playing' || audioTime > 0.05);
  const activeSeg1Idx = hasActivePlayback ? getActiveWordIndex(seg1Tokens, audioTime) : -1;
  const activeSeg2Idx = hasActivePlayback ? getActiveWordIndex(seg2Tokens, audioTime) : -1;
  const activeSeg3Idx = hasActivePlayback ? getActiveWordIndex(seg3Tokens, audioTime) : -1;
  const isInKuralSegment =
    hasActivePlayback &&
    segments.kuralEnd > segments.kuralStart &&
    audioTime >= segments.kuralStart &&
    audioTime < segments.kuralEnd;

  const activeSubtitleState = useMemo(() => {
    if (isInKuralSegment && seg2Tokens.length > 0) {
      return {
        isKural: true,
        window: getSubtitleWindow(seg2Tokens, activeSeg2Idx, 8),
        activeIdx: activeSeg2Idx,
      };
    }
    if (activeSeg3Idx >= 0 && seg3Tokens.length > 0) {
      return {
        isKural: false,
        window: getSubtitleWindow(seg3Tokens, activeSeg3Idx, 9),
        activeIdx: activeSeg3Idx,
      };
    }
    return {
      isKural: false,
      window: getSubtitleWindow(seg1Tokens, activeSeg1Idx, 9),
      activeIdx: activeSeg1Idx,
    };
  }, [isInKuralSegment, seg1Tokens, seg2Tokens, seg3Tokens, activeSeg1Idx, activeSeg2Idx, activeSeg3Idx]);

  const hookTokens = useMemo(() => seg1Tokens.filter((tok) => tok.part === 'h'), [seg1Tokens]);
  const storyBodyTokens = useMemo(() => seg1Tokens.filter((tok) => tok.part === 's'), [seg1Tokens]);
  const seg3Groups = useMemo(() => {
    const groups: { part: TimedToken['part']; tokens: TimedToken[] }[] = [];
    for (const tok of seg3Tokens) {
      const last = groups[groups.length - 1];
      if (last && last.part === tok.part) {
        last.tokens.push(tok);
      } else {
        groups.push({ part: tok.part, tokens: [tok] });
      }
    }
    return groups;
  }, [seg3Tokens]);

  // Gently auto-scroll the active highlighted word into view when story card is expanded
  useEffect(() => {
    if (!expanded || !activeWordRef.current) return;
    activeWordRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [expanded, activeSeg1Idx, activeSeg2Idx, activeSeg3Idx]);

  // Reset slide transform ONLY once the NEW kural.n has actually arrived (prevents old infographic flash)
  useEffect(() => {
    setExpanded(false);
    setSpeedMenuOpen(false);
    if (pendingNavRef.current) {
      setEnterDir(pendingNavRef.current.dir);
      pendingNavRef.current = null;
    }
    setDragY(0);
    setSlidePhase('idle');

    // Proactively preload adjacent Kural artwork so swiping is instant with zero flash
    const nextNum = getAdjacentKuralNum(kural.n, 1);
    const prevNum = getAdjacentKuralNum(kural.n, -1);
    [nextNum, prevNum].forEach((n) => {
      const preload = new Image();
      preload.src = artUrlForKural(n);
    });
  }, [kural.n]);

  // Gently fade out the landing "Swipe up for next" cue after 5.5s
  useEffect(() => {
    if (!showSwipeHint) return;
    const timer = window.setTimeout(() => setShowSwipeHint(false), 5500);
    return () => window.clearTimeout(timer);
  }, [showSwipeHint]);

  // Clean up any pending slide-exit timeout on unmount
  useEffect(() => {
    return () => {
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
    };
  }, []);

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

  const dismissSwipeHint = () => {
    setShowSwipeHint(false);
    try {
      sessionStorage.setItem('kural_swiped_once', '1');
    } catch {
      // ignore storage errors
    }
  };

  // Endless step to previous/next Kural (flows across Starter Topics and wraps 1330 <-> 1)
  const stepKural = (delta: -1 | 1) => {
    onJumpToKuralNum(getAdjacentKuralNum(kural.n, delta));
  };

  const triggerAnimatedStep = (delta: -1 | 1) => {
    const targetNum = getAdjacentKuralNum(kural.n, delta);
    dismissSwipeHint();
    pendingNavRef.current = { targetNum, dir: delta === 1 ? 'up' : 'down' };
    setSlidePhase(delta === 1 ? 'exit-up' : 'exit-down');
    if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
    exitTimerRef.current = window.setTimeout(() => {
      onJumpToKuralNum(targetNum);
    }, 190);
  };

  // Keep fresh refs for the native non-passive touch listeners (critical for Chrome on iOS)
  const swipeStateRef = useRef({
    expanded,
    triggerAnimatedStep,
  });
  swipeStateRef.current = {
    expanded,
    triggerAnimatedStep,
  };

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let currentDy = 0;
    let lockedAxis: 'x' | 'y' | null = null;
    let activeTouch = false;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (
        swipeStateRef.current.expanded ||
        target?.closest('[data-reel-scroll="x"]') ||
        target?.closest('[data-reel-scroll="y"]')
      ) {
        activeTouch = false;
        return;
      }
      activeTouch = true;
      lockedAxis = null;
      currentDy = 0;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      startTime = Date.now();
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!activeTouch || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (!lockedAxis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        lockedAxis = Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x';
      }

      if (lockedAxis === 'y') {
        // Prevent Chrome on iOS / Safari rubber-band & pull-to-refresh while dragging vertically
        if (e.cancelable) e.preventDefault();
        currentDy = dy;
        setEnterDir(null);
        setSlidePhase('dragging');
        setDragY(currentDy);
      }
    };

    const onTouchEnd = () => {
      if (!activeTouch) return;
      activeTouch = false;
      if (lockedAxis !== 'y') return;

      const elapsed = Math.max(1, Date.now() - startTime);
      const velocity = Math.abs(currentDy) / elapsed;
      const triggered = Math.abs(currentDy) > 56 || (Math.abs(currentDy) > 22 && velocity > 0.35);
      const { triggerAnimatedStep: stepFn } = swipeStateRef.current;

      if (triggered && currentDy < 0) {
        stepFn(1);
      } else if (triggered && currentDy > 0) {
        stepFn(-1);
      } else {
        setSlidePhase('snap');
        setDragY(0);
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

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

  const handleStageWheel = (e: React.WheelEvent) => {
    if (expanded) return;
    if (Math.abs(e.deltaY) < 35) return;
    const now = Date.now();
    if (now - lastWheelAtRef.current < 450) return;
    lastWheelAtRef.current = now;
    triggerAnimatedStep(e.deltaY > 0 ? 1 : -1);
  };

  const handleStageTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      if (!isLiked) onToggleLike(kural.n);
      setHeartBurst(true);
      window.setTimeout(() => setHeartBurst(false), 740);
    }
    lastTapRef.current = now;
  };

  const stageMotionStyle: React.CSSProperties =
    slidePhase === 'dragging'
      ? { transform: `translateY(${dragY}px)`, transition: 'none' }
      : slidePhase === 'exit-up'
        ? { transform: 'translateY(-100%)', transition: 'transform 200ms ease-out' }
        : slidePhase === 'exit-down'
          ? { transform: 'translateY(100%)', transition: 'transform 200ms ease-out' }
          : slidePhase === 'snap'
            ? { transform: 'translateY(0)', transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)' }
            : {};

  const badgeTopicTitle = activeTopic
    ? rt.topics[activeTopic.id] || localizedChapterName
    : localizedChapterName;

  const streakCount = Math.max(1, completedCount);

  return (
    <div className="kv-foreground min-h-dvh w-full bg-olai text-mai grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)_360px]">
      {/* 1. DESKTOP LEFT SIDEBAR (Instagram Web style, 100% Kalvettu tokens & logical properties) */}
      <aside className="hidden lg:flex flex-col justify-between p-4 bg-sangu border-e border-line sticky top-0 h-dvh">
        <div className="space-y-6">
          {/* Brand (clean text, no Feed icon badge or Live indicator) */}
          <button
            type="button"
            onClick={() => onJumpToKuralNum(95)}
            className="flex items-center px-2 pt-1 text-start cursor-pointer kv-tap"
          >
            <span className="kv-text-title text-mai leading-tight break-words">{t.brandShort}</span>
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
          {showInstallButton && (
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
            ref={stageRef}
            onClick={handleStageTap}
            onWheel={handleStageWheel}
            className="kv-reel-stage w-full h-dvh lg:w-[390px] lg:h-[min(740px,calc(100dvh-120px))] lg:rounded-[28px] lg:border-2 lg:border-venkalam lg:shadow-lift flex flex-col justify-end"
          >
            {/* Mobile Stories Topic Rings (positioned cleanly below the persistent Mobile Header) */}
            <div
              className={`lg:hidden absolute inset-x-0 z-20 px-4 pb-3 ${
                langCode === 'en-US' ? 'top-[96px]' : 'top-[58px]'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                data-reel-scroll="x"
                className="kv-reel-scroll-x flex items-center gap-3 overflow-x-auto pb-1 kv-no-scrollbar"
              >
                {STARTER_TOPICS.map((topic) => {
                  const label = rt.topics[topic.id] || topic.titles['en-US'];
                  const isCurrentTopic = activeTopic?.id === topic.id;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => onJumpToKuralNum(topic.coverKural)}
                      className="flex flex-col items-center gap-1 shrink-0 cursor-pointer kv-tap"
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

            {/* Finger-Following Vertical Swipe Layer (1:1 drag + smooth slide transition) */}
            <div
              key={kural.n}
              className={`absolute inset-0 flex flex-col justify-end ${
                enterDir === 'up'
                  ? 'kv-reel-enter-up'
                  : enterDir === 'down'
                    ? 'kv-reel-enter-down'
                    : ''
              }`}
              style={stageMotionStyle}
            >
              {/* Full-bleed 9:16 R2 Artwork (keyed by kural.n so previous bitmap never flashes) */}
              {kural.infographic && (
                <img
                  key={kural.n}
                  src={kural.infographic}
                  alt={displayTitle}
                  ref={(el) => {
                    if (el && el.complete && el.naturalWidth > 0 && loadedArtUrl !== kural.infographic) {
                      setLoadedArtUrl(kural.infographic);
                    }
                  }}
                  onLoad={() => setLoadedArtUrl(kural.infographic)}
                  className={`absolute inset-0 w-full h-full object-cover pointer-events-none transition-all duration-300 ${
                    loadedArtUrl !== kural.infographic
                      ? 'opacity-0 scale-100'
                      : expanded
                        ? 'scale-105 opacity-70'
                        : 'scale-100 opacity-100'
                  }`}
                />
              )}

            {/* Autoplay-Blocked Floating Pill (vanishes immediately once playback starts) */}
            {audioTrack && autoplayBlocked && audioStatus !== 'playing' && (
              <div
                className="absolute inset-x-0 top-[38%] -translate-y-1/2 z-20 flex justify-center px-4 pointer-events-none"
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
                onClick={() => {
                  if (!isLiked) {
                    setLikePop(true);
                    window.setTimeout(() => setLikePop(false), 360);
                  }
                  onToggleLike(kural.n);
                }}
                className="flex flex-col items-center gap-1 cursor-pointer kv-tap"
                aria-label={rt.like}
                aria-pressed={isLiked}
              >
                <span className="w-11 h-11 rounded-full kv-reel-hud grid place-items-center">
                  <JasmineLikeIcon
                    className={`w-5 h-5 ${isLiked ? 'text-manjal' : 'text-on-karungal'} ${
                      likePop ? 'kv-action-pop' : ''
                    }`}
                    filled={isLiked}
                  />
                </span>
                <span className="kv-text-caption text-on-karungal kv-reel-rail__label">{rt.like}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isSaved) {
                    setSavePop(true);
                    window.setTimeout(() => setSavePop(false), 360);
                  }
                  onToggleSave();
                }}
                className="flex flex-col items-center gap-1 cursor-pointer kv-tap"
                aria-label={isSaved ? rt.savedOffline : rt.save}
                aria-pressed={isSaved}
              >
                <span className="w-11 h-11 rounded-full kv-reel-hud grid place-items-center">
                  <LotusSavedIcon
                    className={`w-5 h-5 ${isSaved ? 'text-manjal' : 'text-on-karungal'} ${
                      savePop ? 'kv-action-pop' : ''
                    }`}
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
                  className="flex flex-col items-center gap-1 cursor-pointer kv-tap"
                  aria-label={audioStatus === 'playing' ? t.pauseStory : t.playStory}
                >
                  <span
                    className={`w-11 h-11 rounded-full bg-manjal text-on-manjal shadow-lift grid place-items-center transition-transform duration-150 ${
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
                      className="kv-pop-in absolute end-full me-2 top-1/2 -translate-y-1/2 z-30 bg-karungal border border-karungal-line rounded-kv-bead p-1 shadow-lift"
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
                              className={`min-h-[36px] px-2 py-1 rounded-kv-bead kv-text-caption font-semibold cursor-pointer kv-tap whitespace-nowrap ${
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
                    className="flex flex-col items-center gap-1 cursor-pointer kv-tap"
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
              {showSwipeHint && !expanded && !(audioTrack && autoplayBlocked && audioStatus !== 'playing') && (
                <div className="lg:hidden flex justify-start pb-0.5 pointer-events-none">
                  <span className="kv-reel-hud kv-swipe-bob px-3 py-1 rounded-kv-bead inline-flex items-center gap-1.5 kv-text-caption text-manjal font-semibold shadow-lift">
                    <ChevronsUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{rt.swipeUpHint}</span>
                  </span>
                </div>
              )}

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
                  <div
                    data-reel-scroll="y"
                    className="kv-reel-scroll-y pt-2 border-t border-karungal-line space-y-2 max-h-[220px] overflow-y-auto"
                  >
                    {hookTokens.length > 0 && (
                      <p className="kv-text-caption text-manjal font-semibold leading-relaxed">
                        {hookTokens.map((tok) => {
                          const isActive = tok.isWord && tok.index === activeSeg1Idx;
                          return (
                            <span
                              key={tok.index}
                              ref={isActive ? activeWordRef : undefined}
                              className={
                                isActive
                                  ? 'bg-manjal text-on-manjal rounded px-1 font-semibold transition-colors duration-100'
                                  : undefined
                              }
                            >
                              {tok.text}
                            </span>
                          );
                        })}
                      </p>
                    )}
                    {storyBodyTokens.length > 0 && (
                      <p className="kv-text-caption text-on-karungal leading-relaxed">
                        {storyBodyTokens.map((tok) => {
                          const isActive = tok.isWord && tok.index === activeSeg1Idx;
                          return (
                            <span
                              key={tok.index}
                              ref={isActive ? activeWordRef : undefined}
                              className={
                                isActive
                                  ? 'bg-manjal text-on-manjal rounded px-1 font-semibold transition-colors duration-100'
                                  : undefined
                              }
                            >
                              {tok.text}
                            </span>
                          );
                        })}
                      </p>
                    )}
                    {seg3Groups.map((group) => (
                      <p
                        key={group.part}
                        className={`kv-text-caption leading-relaxed ${
                          group.part === 'm' || group.part === 'c'
                            ? 'text-manjal font-semibold'
                            : 'text-on-karungal font-semibold'
                        }`}
                      >
                        {group.tokens.map((tok) => {
                          const isActive = tok.isWord && tok.index === activeSeg3Idx;
                          return (
                            <span
                              key={tok.index}
                              ref={isActive ? activeWordRef : undefined}
                              className={
                                isActive
                                  ? 'bg-manjal text-on-manjal rounded px-1 font-semibold transition-colors duration-100'
                                  : undefined
                              }
                            >
                              {tok.text}
                            </span>
                          );
                        })}
                      </p>
                    ))}
                    <div className="kv-text-caption text-manjal text-end font-semibold">
                      {rt.showLess}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-end justify-between gap-2 pt-1.5 border-t border-karungal-line kv-text-caption">
                    <span
                      className="min-w-0 leading-snug break-words"
                      aria-live="off"
                      lang={activeSubtitleState.isKural ? 'ta' : undefined}
                      dir={activeSubtitleState.isKural ? 'ltr' : undefined}
                    >
                      {activeSubtitleState.window.hasLeadingEllipsis && (
                        <span className="text-on-karungal-soft">... </span>
                      )}
                      {activeSubtitleState.window.tokens.map((tok) => {
                        const activeIdx = activeSubtitleState.activeIdx;
                        const isCurrent = tok.isWord && activeIdx >= 0 && tok.index === activeIdx;
                        const isSpoken = activeIdx >= 0 && tok.index < activeIdx;
                        return (
                          <span
                            key={tok.index}
                            className={
                              isCurrent
                                ? 'text-manjal font-semibold transition-colors duration-100'
                                : isSpoken
                                  ? 'text-on-karungal transition-colors duration-100'
                                  : 'text-on-karungal-soft'
                            }
                          >
                            {tok.text}
                          </span>
                        );
                      })}
                      {activeSubtitleState.window.hasTrailingEllipsis && (
                        <span className="text-on-karungal-soft"> ...</span>
                      )}
                    </span>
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
          </div>

          {/* Desktop Up / Down Reel Steppers (endless navigation, never disabled) */}
          <div className="hidden lg:flex flex-col gap-2">
            <button
              type="button"
              onClick={() => stepKural(-1)}
              className="w-12 h-12 rounded-full bg-sangu border border-line-strong text-mai grid place-items-center shadow-lift cursor-pointer kv-tap"
              aria-label={t.prevKural}
            >
              <ChevronUp className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => stepKural(1)}
              className="w-12 h-12 rounded-full bg-sangu border border-line-strong text-mai grid place-items-center shadow-lift cursor-pointer kv-tap"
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

          {/* 30-Second Story + Takeaway (with full spoken word-by-word karaoke highlight) */}
          <div className="kv-card space-y-3 p-4">
            <div className="kv-text-caption text-kaavi font-semibold">{rt.storyLabel}</div>
            {hookTokens.length > 0 && (
              <p className="kv-text-body text-mai font-semibold leading-relaxed">
                {hookTokens.map((tok) => {
                  const isActive = tok.isWord && tok.index === activeSeg1Idx;
                  return (
                    <span
                      key={tok.index}
                      className={
                        isActive
                          ? 'bg-manjal text-on-manjal rounded px-1 font-semibold transition-colors duration-100'
                          : undefined
                      }
                    >
                      {tok.text}
                    </span>
                  );
                })}
              </p>
            )}
            {storyBodyTokens.length > 0 && (
              <p className="kv-text-body text-mai leading-relaxed">
                {storyBodyTokens.map((tok) => {
                  const isActive = tok.isWord && tok.index === activeSeg1Idx;
                  return (
                    <span
                      key={tok.index}
                      className={
                        isActive
                          ? 'bg-manjal text-on-manjal rounded px-1 font-semibold transition-colors duration-100'
                          : undefined
                      }
                    >
                      {tok.text}
                    </span>
                  );
                })}
              </p>
            )}
            {seg3Groups.length > 0 && (
              <div className="p-3 rounded-kv-tile bg-manjal-wash text-mai space-y-2">
                {seg3Groups.map((group) => (
                  <p key={group.part} className="kv-text-caption text-mai font-semibold leading-relaxed">
                    {group.tokens.map((tok) => {
                      const isActive = tok.isWord && tok.index === activeSeg3Idx;
                      return (
                        <span
                          key={tok.index}
                          className={
                            isActive
                              ? 'bg-manjal text-on-manjal rounded px-1 font-semibold transition-colors duration-100'
                              : undefined
                          }
                        >
                          {tok.text}
                        </span>
                      );
                    })}
                  </p>
                ))}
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
