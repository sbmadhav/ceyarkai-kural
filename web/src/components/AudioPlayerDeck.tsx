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
      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#F6EBD0] flex items-center justify-center text-slate-500">
            <Volume2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-extrabold text-slate-800">Chirp 3: HD Audio Not Synthesized for This Kural Yet</div>
            <div className="text-xs text-slate-600">
              Tap <strong>#1, #11, #24, or #30</strong> above to hear full Matched-Persona Leda + Tamil stitch audio!
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-panel rounded-3xl p-4 sm:p-5 space-y-3.5">
      {/* Top Row: Voice Badge + Live Equalizer + Jump to Tamil Kural */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex items-end gap-0.5 h-5 px-2.5 py-1 rounded-full bg-[#118AB2]/12 border border-[#118AB2]/25">
            <span className={`w-1 rounded-full bg-[#118AB2] h-full origin-bottom ${isPlaying ? 'animate-eq-1' : 'scale-y-30'}`} />
            <span className={`w-1 rounded-full bg-[#EF476F] h-full origin-bottom ${isPlaying ? 'animate-eq-2' : 'scale-y-50'}`} />
            <span className={`w-1 rounded-full bg-[#FFB703] h-full origin-bottom ${isPlaying ? 'animate-eq-3' : 'scale-y-30'}`} />
            <span className={`w-1 rounded-full bg-[#06D6A0] h-full origin-bottom ${isPlaying ? 'animate-eq-4' : 'scale-y-40'}`} />
          </div>
          <div className="text-xs font-extrabold text-slate-800">
            Chirp 3: HD · <span className="text-[#118AB2] font-mono">{audioTrackLang}</span>
            <span className="text-slate-500 font-semibold"> + ta-IN Kural Stitch</span>
          </div>
        </div>

        <button
          onClick={onJumpToKural}
          className={`bouncy-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border ${
            isKuralMoment
              ? 'bg-[#FFD166] text-slate-900 border-amber-500'
              : 'bg-white text-amber-800 border-[#F3D99B] hover:border-amber-500'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Jump to Tamil Kural
        </button>
      </div>

      {/* Interactive 3-Segment Scrubbable Timeline */}
      <div className="space-y-1.5">
        <div
          className="relative h-4 rounded-full bg-[#F3E5C2] cursor-pointer overflow-hidden border border-[#E6D09B]"
          onClick={(e) => {
            if (total <= 0) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            onSeek(ratio * total);
          }}
        >
          {/* Highlighted Canonical Tamil Kural Segment Zone */}
          <div
            className="absolute inset-y-0 bg-[#FFD166]/85 border-x border-amber-500/60"
            style={{ left: `${kStartPct}%`, width: `${Math.max(4, kEndPct - kStartPct)}%` }}
            title="Canonical Tamil Kural Recitation Segment"
          />
          {/* Played Fill */}
          <div
            className="absolute inset-y-0 left-0 rounded-full transition-all duration-150"
            style={{
              width: `${pct}%`,
              background: isKuralMoment
                ? 'linear-gradient(90deg, #118AB2, #FFB703)'
                : 'linear-gradient(90deg, #118AB2, #06D6A0)',
            }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono font-bold text-slate-600">
          <span>{fmt(currentTime)}</span>
          <span className="text-amber-700 font-sans">
            Story · <strong className="px-1.5 py-0.5 rounded bg-[#FFD166]/60 text-slate-900">✨ Tamil Kural</strong> · Meaning
          </span>
          <span>{fmt(total)}</span>
        </div>
      </div>

      {/* Transport Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-2">
          <button
            onClick={() => onSkip(-10)}
            className="bouncy-btn p-2.5 rounded-2xl bg-white border border-[#EED7A1] text-slate-700"
            aria-label="Rewind 10 seconds"
            title="Rewind 10s"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={onTogglePlay}
            className="bouncy-btn w-12 h-12 rounded-2xl bg-[#EF476F] text-white flex items-center justify-center shadow-lg"
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
          >
            {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
          </button>

          <button
            onClick={() => onSkip(10)}
            className="bouncy-btn p-2.5 rounded-2xl bg-white border border-[#EED7A1] text-slate-700"
            aria-label="Forward 10 seconds"
            title="Forward 10s"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onCycleSpeed}
            className="bouncy-btn inline-flex items-center gap-1 px-3 py-2 rounded-2xl bg-white border border-[#EED7A1] text-xs font-extrabold text-slate-800"
            title="Playback speed (0.75x slow learning, 1x, 1.25x)"
          >
            <Gauge className="w-3.5 h-3.5 text-[#118AB2]" />
            {playbackRate}x
          </button>

          <button
            onClick={onToggleLoop}
            className={`bouncy-btn p-2 rounded-2xl border ${
              loop
                ? 'bg-[#06D6A0] border-emerald-500 text-slate-900'
                : 'bg-white border-[#EED7A1] text-slate-600'
            }`}
            aria-label="Toggle Loop"
            title="Loop audio"
          >
            <Repeat className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleMute}
            className="bouncy-btn p-2 rounded-2xl bg-white border border-[#EED7A1] text-slate-700"
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#EF476F]" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
