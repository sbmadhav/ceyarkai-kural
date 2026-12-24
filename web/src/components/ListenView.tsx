import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { KuralAudioTrack, KuralItem, KuralLocaleScript } from '../types';
import { cleanDisplayTitle, formatNum, getReelStrings, getUiStrings } from '../utils/i18n';
import {
  buildTimedTokens,
  computeAudioSegments,
  getActiveWordIndex,
  getSubtitleWindow,
} from '../utils/subtitleSync';

interface ListenViewProps {
  kural: KuralItem;
  script: KuralLocaleScript;
  audioTrack: KuralAudioTrack | null;
  langCode: string;
  isPlaying: boolean;
  autoplayBlocked?: boolean;
  audioTime?: number;
  audioDur?: number;
  narratedKurals: number[];
  onTogglePlay: () => void;
  onSeek?: (sec: number) => void;
  onJumpToKuralNum: (kNum: number) => void;
}

/**
 * Kalvettu Listen Mode (zero-scroll viewport-locked stage + live audio-synced subtitles):
 * - Fits cleanly inside 100dvh on both mobile (with bottom dock clearance) and desktop
 * - Artwork scales dynamically in flex-1 min-h-0 stage with zero vertical scrollbar
 * - Live moving subtitle strip synced to audioTime across Story -> Tamil Couplet -> Takeaway
 */
export const ListenView: React.FC<ListenViewProps> = ({
  kural,
  script,
  audioTrack,
  langCode,
  isPlaying,
  autoplayBlocked = false,
  audioTime = 0,
  audioDur = 0,
  narratedKurals,
  onTogglePlay,
  onSeek,
  onJumpToKuralNum,
}) => {
  const t = getUiStrings(langCode);
  const rt = getReelStrings(langCode);
  const idx = narratedKurals.indexOf(kural.n);
  const safeIdx = idx >= 0 ? idx : 0;
  const hasPrev = safeIdx > 0;
  const hasNext = safeIdx < narratedKurals.length - 1;
  const displayTitle = cleanDisplayTitle(script.t || kural.t);

  const segments = useMemo(
    () => computeAudioSegments(audioTrack, audioDur),
    [audioTrack, audioDur]
  );

  const totalDur = Math.max(1, audioDur || audioTrack?.dur || 32);
  const progressPct = Math.min(100, Math.max(0, (audioTime / totalDur) * 100));

  const storyTokens = useMemo(
    () => buildTimedTokens(script.s || script.c || '', segments.storyStart, segments.storyEnd, langCode),
    [script.s, script.c, segments.storyStart, segments.storyEnd, langCode]
  );

  const kuralText = `${kural.l1} ${kural.l2}`.trim();
  const hasKuralSpan = segments.kuralEnd > segments.kuralStart;

  const kuralTokens = useMemo(
    () =>
      hasKuralSpan
        ? buildTimedTokens(kuralText, segments.kuralStart, segments.kuralEnd, 'ta-IN')
        : [],
    [hasKuralSpan, kuralText, segments.kuralStart, segments.kuralEnd]
  );

  const meaningText = (script.m || script.c || '').trim();
  const meaningTokens = useMemo(
    () => buildTimedTokens(meaningText, segments.meaningStart, segments.meaningEnd, langCode),
    [meaningText, segments.meaningStart, segments.meaningEnd, langCode]
  );

  const activeSegment: 'story' | 'kural' | 'meaning' =
    hasKuralSpan && audioTime >= segments.kuralStart && audioTime < segments.kuralEnd
      ? 'kural'
      : audioTime >= segments.meaningStart && meaningTokens.length > 0
        ? 'meaning'
        : 'story';

  const activeTokens =
    activeSegment === 'kural'
      ? kuralTokens
      : activeSegment === 'meaning'
        ? meaningTokens
        : storyTokens;

  const activeWordIdx = getActiveWordIndex(activeTokens, audioTime);
  const subtitleWindow = getSubtitleWindow(
    activeTokens,
    activeWordIdx,
    activeSegment === 'kural' ? 8 : 10
  );

  const segmentLabel =
    activeSegment === 'kural'
      ? `${t.kural} ${formatNum(langCode, kural.n)}`
      : activeSegment === 'meaning'
        ? rt.meaningInLang
        : rt.storyLabel;

  return (
    <div className="kv-listen">
      {/* Compact Header Strip */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-4 pt-2 pb-1">
        <span className="px-2.5 py-0.5 rounded-kv-bead bg-karungal-raised border border-karungal-line kv-text-caption text-manjal font-semibold shrink-0">
          {t.kural} {formatNum(langCode, kural.n)}
        </span>
        <h1 className="kv-text-label text-on-karungal text-center min-w-0">
          {displayTitle}
        </h1>
        {narratedKurals.length > 0 ? (
          <span className="kv-text-caption text-on-karungal-soft shrink-0 kv-time" dir="ltr">
            {formatNum(langCode, safeIdx + 1)} / {formatNum(langCode, narratedKurals.length)}
          </span>
        ) : (
          <span className="w-8 shrink-0" aria-hidden="true" />
        )}
      </div>

      {/* Flexible Artwork / Couplet Stage (scales cleanly to remaining height with zero scroll) */}
      <div className="kv-listen__figure">
        {kural.infographic ? (
          <img
            src={kural.infographic}
            alt={displayTitle}
            className="max-h-full max-w-full w-auto h-auto object-contain rounded-kv-card border border-karungal-line shadow-lift"
          />
        ) : (
          <div className="kv-slab w-full max-w-md">
            <span className="kv-slab__label">
              {t.kural} {formatNum(langCode, kural.n)}
            </span>
            <p className="kv-verse" lang="ta" dir="ltr">
              {kural.l1}
              <br />
              {kural.l2}
            </p>
          </div>
        )}
      </div>

      <div className="kv-plinth kv-plinth--stone shrink-0" />

      {/* Bottom Live Subtitle & Controls Plinth */}
      <div className="kv-listen__plinth">
        {/* Live Audio-Synced Subtitle Stage */}
        <div
          className="w-full max-w-xl rounded-kv-tile bg-karungal-raised border border-karungal-line px-3.5 py-2.5 min-h-[72px] flex flex-col items-center justify-center gap-1 text-center"
          aria-live="off"
        >
          <span className="kv-text-caption text-manjal font-semibold">
            {segmentLabel}
          </span>
          <p
            className="kv-text-body text-on-karungal leading-snug"
            lang={activeSegment === 'kural' ? 'ta' : undefined}
            dir={activeSegment === 'kural' ? 'ltr' : undefined}
          >
            {subtitleWindow.hasLeadingEllipsis && (
              <span className="text-on-karungal-soft">… </span>
            )}
            {subtitleWindow.tokens.map((tok) => {
              const isActive = tok.isWord && tok.index === activeWordIdx;
              const isSpoken = tok.isWord && activeWordIdx >= 0 && tok.index < activeWordIdx;
              return (
                <span
                  key={tok.index}
                  className={
                    isActive
                      ? 'bg-manjal text-on-manjal rounded px-1 font-semibold'
                      : isSpoken
                        ? 'text-on-karungal'
                        : 'text-on-karungal-soft'
                  }
                >
                  {tok.text}
                </span>
              );
            })}
            {subtitleWindow.hasTrailingEllipsis && (
              <span className="text-on-karungal-soft"> …</span>
            )}
          </p>
        </div>

        {/* Clickable Audio Progress Bar */}
        {audioTrack && (
          <div
            role="progressbar"
            aria-valuenow={Math.round(progressPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            onClick={(e) => {
              if (!onSeek) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
              onSeek(ratio * totalDur);
            }}
            className="kv-reel-progress w-full max-w-md cursor-pointer"
          >
            <div className="kv-reel-progress__fill" style={{ inlineSize: `${progressPct}%` }} />
          </div>
        )}

        {/* Tactile Prev / Play-Pause / Next Controls */}
        <div className="flex items-center justify-center gap-6">
          <button
            type="button"
            disabled={!hasPrev}
            onClick={() => hasPrev && onJumpToKuralNum(narratedKurals[safeIdx - 1])}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-kv-bead border border-karungal-line bg-karungal-raised text-on-karungal flex items-center justify-center cursor-pointer disabled:opacity-30"
            aria-label={t.prevKural}
          >
            <ChevronLeft className="w-7 h-7 kv-points" />
          </button>

          {audioTrack && (
            <button
              type="button"
              onClick={onTogglePlay}
              className={`kv-play w-20 h-20 lg:w-24 lg:h-24 ${
                autoplayBlocked && !isPlaying ? 'animate-pulse ring-4 ring-manjal/50' : ''
              }`}
              aria-label={isPlaying ? t.pauseStory : t.playStory}
            >
              {isPlaying ? <Pause className="w-9 h-9 lg:w-10 lg:h-10" /> : <Play className="w-9 h-9 lg:w-10 lg:h-10 kv-points" />}
            </button>
          )}

          <button
            type="button"
            disabled={!hasNext}
            onClick={() => hasNext && onJumpToKuralNum(narratedKurals[safeIdx + 1])}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-kv-bead border border-karungal-line bg-karungal-raised text-on-karungal flex items-center justify-center cursor-pointer disabled:opacity-30"
            aria-label={t.nextKural}
          >
            <ChevronRight className="w-7 h-7 kv-points" />
          </button>
        </div>

        <p className="kv-text-caption text-on-karungal-soft text-center">
          {t.autoLoopNote}
        </p>
      </div>
    </div>
  );
};
