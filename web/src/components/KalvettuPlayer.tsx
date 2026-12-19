import React from 'react';
import { Pause, Play } from 'lucide-react';
import type { KuralAudioTrack } from '../types';
import { getUiStrings } from '../utils/i18n';

interface KalvettuPlayerProps {
  audioTrack: KuralAudioTrack;
  langCode: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  slowMode: boolean;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onToggleSlow: () => void;
}

function fmt(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Kalvettu Audio Player (Section 6.6):
 * - Mirrors fully in RTL (play button on start side, Story at start of track)
 * - Only .kv-time stays dir="ltr"
 * - 3 real-duration parts (Story, Kural, Meaning) + 72px play + Slow (0.75x) toggle
 */
export const KalvettuPlayer: React.FC<KalvettuPlayerProps> = ({
  audioTrack,
  langCode,
  isPlaying,
  currentTime,
  duration,
  slowMode,
  onTogglePlay,
  onSeek,
  onToggleSlow,
}) => {
  const t = getUiStrings(langCode);
  const total = Math.max(1, duration || audioTrack.dur || 60);
  const kStart = audioTrack.kuralStart != null ? audioTrack.kuralStart : total * 0.5;
  const kEnd = audioTrack.kuralEnd != null ? audioTrack.kuralEnd : Math.min(total, kStart + 5);

  const parts = [
    { id: 'story', label: t.story, start: 0, end: kStart },
    { id: 'kural', label: t.kural, start: kStart, end: kEnd },
    { id: 'meaning', label: t.meaning, start: kEnd, end: total },
  ];

  return (
    <div className="kv-player">
      <button
        type="button"
        onClick={onTogglePlay}
        className="kv-play"
        aria-label={isPlaying ? t.pauseStory : t.playStory}
      >
        {isPlaying ? <Pause className="w-7 h-7" /> : <Play className="w-7 h-7 kv-points" />}
      </button>

      <div className="kv-track">
        <div className="kv-parts">
          {parts.map((part) => {
            const partDur = Math.max(1, part.end - part.start);
            const isCurrent = currentTime >= part.start && currentTime < part.end;
            let fillPct = 0;
            if (currentTime >= part.end) fillPct = 100;
            else if (currentTime > part.start) {
              fillPct = Math.min(100, Math.max(0, ((currentTime - part.start) / partDur) * 100));
            }

            return (
              <button
                key={part.id}
                type="button"
                onClick={() => onSeek(part.start)}
                aria-current={isCurrent ? 'true' : undefined}
                className="kv-part"
                style={{ flexGrow: Math.max(2, Math.round(partDur)) }}
              >
                <span className="kv-part__bar">
                  <span
                    className="kv-part__fill"
                    style={{ '--kv-progress': `${fillPct.toFixed(1)}%` } as React.CSSProperties}
                  />
                </span>
                <span>{part.label}</span>
              </button>
            );
          })}
        </div>

        <div className="kv-meta">
          <span className="kv-time" dir="ltr">
            {fmt(currentTime)} / {fmt(total)}
          </span>
          <span>{t.tapPartToJump}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={onToggleSlow}
        aria-pressed={slowMode}
        className="kv-toggle"
      >
        {t.slow}
      </button>
    </div>
  );
};
