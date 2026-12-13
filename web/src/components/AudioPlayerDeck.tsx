import React from 'react';
import {
  Gauge,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { KuralAudioTrack } from '../types';

interface AudioPlayerDeckProps {
  audioTrack: KuralAudioTrack | null;
  audioTrackLang: string | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  muted: boolean;
  loop: boolean;
  isKuralMoment: boolean;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onSkip: (deltaSec: number) => void;
  onCycleSpeed: () => void;
  onToggleMute: () => void;
  onToggleLoop: () => void;
  onJumpToKural: () => void;
}

function fmt(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const AudioPlayerDeck: React.FC<AudioPlayerDeckProps> = ({
  audioTrack,
  audioTrackLang,
  isPlaying,
  currentTime,
  duration,
  playbackRate,
  muted,
  loop,
  isKuralMoment,
  onTogglePlay,
  onSeek,
  onSkip,
  onCycleSpeed,
  onToggleMute,
  onToggleLoop,
  onJumpToKural,
}) => {
  const total = duration || audioTrack?.dur || 0;
  const pct = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;
  const kStartPct =
    total > 0 && audioTrack?.kuralStart != null ? (audioTrack.kuralStart / total) * 100 : 48;
  const kEndPct =
    total > 0 && audioTrack?.kuralEnd != null ? (audioTrack.kuralEnd / total) * 100 : 58;

  if (!audioTrack) {
    return (
      <div className="olai-card rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#F6EAD0] flex items-center justify-center text-[#8C5A1B]">
            <Volume2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-extrabold text-[#221B16]">Audio Coming Soon for This Kural</div>
            <div className="text-xs text-[#5C4938]">
              Select <strong>#1, #11, #24, or #30</strong> above to listen to the narrated story and classical Tamil couplet.
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="olai-card rounded-3xl p-4 sm:p-5 space-y-3.5">
      {/* Top Row: Voice Badge + Live Equalizer (animates only when playing) + Jump to Tamil Kural */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex items-end gap-0.5 h-5 px-2.5 py-1 rounded-full bg-[#0E6B78]/10 border border-[#0E6B78]/25">
            <span className={`w-1 rounded-full bg-[#0E6B78] h-full origin-bottom ${isPlaying ? 'animate-eq-1' : 'scale-y-30'}`} />
            <span className={`w-1 rounded-full bg-[#B8422B] h-full origin-bottom ${isPlaying ? 'animate-eq-2' : 'scale-y-50'}`} />
            <span className={`w-1 rounded-full bg-[#D99B26] h-full origin-bottom ${isPlaying ? 'animate-eq-3' : 'scale-y-30'}`} />
            <span className={`w-1 rounded-full bg-[#0E6B78] h-full origin-bottom ${isPlaying ? 'animate-eq-4' : 'scale-y-40'}`} />
          </div>
          <div className="text-xs font-extrabold text-[#221B16]">
            Storyteller Audio · <span className="text-[#0E6B78] font-mono">{audioTrackLang}</span>
            <span className="text-[#6E5A46] font-semibold"> + Tamil Kural</span>
          </div>
        </div>

        <button
          onClick={onJumpToKural}
          className={`tactile-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border ${
            isKuralMoment
              ? 'bg-[#F3C969] text-[#221B16] border-[#C4841D]'
              : 'bg-[#FFF9EB] text-[#8C4A1C] border-[#D9B46A] hover:border-[#B8422B]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Hear Tamil Kural
        </button>
      </div>

      {/* Interactive 3-Segment Scrubbable Timeline */}
      <div className="space-y-1.5">
        <div
          className="relative h-3.5 rounded-full bg-[#F2E4C5] cursor-pointer overflow-hidden border border-[#DFC690]"
          onClick={(e) => {
            if (total <= 0) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            onSeek(ratio * total);
          }}
        >
          {/* Highlighted Canonical Tamil Kural Segment Zone */}
          <div
            className="absolute inset-y-0 bg-[#F3C969]/90 border-x border-[#C4841D]/70"
            style={{ left: `${kStartPct}%`, width: `${Math.max(4, kEndPct - kStartPct)}%` }}
            title="Classical Tamil Kural Recitation"
          />
          {/* Played Fill */}
          <div
            className="absolute inset-y-0 left-0 rounded-full transition-all duration-150"
            style={{
              width: `${pct}%`,
              background: isKuralMoment
                ? 'linear-gradient(90deg, #B8422B, #D99B26)'
                : 'linear-gradient(90deg, #0E6B78, #2A8C96)',
            }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono font-bold text-[#6E5A46]">
          <span>{fmt(currentTime)}</span>
          <span className="text-[#8C4A1C] font-sans">
            Story · <strong className="px-1.5 py-0.5 rounded bg-[#F3C969]/55 text-[#221B16]">Tamil Kural</strong> · Meaning
          </span>
          <span>{fmt(total)}</span>
        </div>
      </div>

      {/* Transport Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-2">
          <button
            onClick={() => onSkip(-10)}
            className="tactile-btn p-2.5 rounded-2xl bg-[#FFF9EB] border border-[#DFC690] text-[#5C4938]"
            aria-label="Rewind 10 seconds"
            title="Rewind 10s"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={onTogglePlay}
            className="tactile-btn w-12 h-12 rounded-2xl bg-[#B8422B] text-[#FFFDF7] flex items-center justify-center shadow-md"
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
          >
            {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
          </button>

          <button
            onClick={() => onSkip(10)}
            className="tactile-btn p-2.5 rounded-2xl bg-[#FFF9EB] border border-[#DFC690] text-[#5C4938]"
            aria-label="Forward 10 seconds"
            title="Forward 10s"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onCycleSpeed}
            className="tactile-btn inline-flex items-center gap-1 px-3 py-2 rounded-2xl bg-[#FFF9EB] border border-[#DFC690] text-xs font-extrabold text-[#221B16]"
            title="Playback speed (0.75x slow learning, 1x, 1.25x)"
          >
            <Gauge className="w-3.5 h-3.5 text-[#0E6B78]" />
            {playbackRate}x
          </button>

          <button
            onClick={onToggleLoop}
            className={`tactile-btn p-2 rounded-2xl border ${
              loop
                ? 'bg-[#0E6B78] border-[#0E6B78] text-white'
                : 'bg-[#FFF9EB] border-[#DFC690] text-[#5C4938]'
            }`}
            aria-label="Toggle Loop"
            title="Loop audio"
          >
            <Repeat className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleMute}
            className="tactile-btn p-2 rounded-2xl bg-[#FFF9EB] border border-[#DFC690] text-[#5C4938]"
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#B8422B]" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
