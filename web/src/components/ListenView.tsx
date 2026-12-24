import React from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { KuralAudioTrack, KuralItem, KuralLocaleScript } from '../types';
import { formatNum, getUiStrings } from '../utils/i18n';

interface ListenViewProps {
  kural: KuralItem;
  script: KuralLocaleScript;
  audioTrack: KuralAudioTrack | null;
  langCode: string;
  isPlaying: boolean;
  autoplayBlocked?: boolean;
  narratedKurals: number[];
  onTogglePlay: () => void;
  onJumpToKuralNum: (kNum: number) => void;
}

/**
 * Kalvettu Listen Mode for ages 2 to 4 (Section 7.4):
 * - Night theme (set on root by App.tsx)
 * - 71.4% picture / 28.6% granite plinth split
 * - Play 96px (.kv-play--xl), Previous & Next 64px
 * - Previous & Next step ONLY across kurals narrated in the current language (fixes D4)
 * - Shows "Story X of Y" as dots + auto-loop note in plain words
 */
export const ListenView: React.FC<ListenViewProps> = ({
  kural,
  script,
  audioTrack,
  langCode,
  isPlaying,
  autoplayBlocked = false,
  narratedKurals,
  onTogglePlay,
  onJumpToKuralNum,
}) => {
  const t = getUiStrings(langCode);
  const idx = narratedKurals.indexOf(kural.n);
  const safeIdx = idx >= 0 ? idx : 0;
  const hasPrev = safeIdx > 0;
  const hasNext = safeIdx < narratedKurals.length - 1;

  return (
    <div className="kv-listen">
      <div className="kv-listen__figure">
        {kural.infographic ? (
          <img
            src={kural.infographic}
            alt={kural.t}
            className="w-full max-w-md aspect-[4/5] object-cover rounded-kv-card border border-karungal-line"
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

      <div className="kv-plinth kv-plinth--stone" />

      <div className="kv-listen__plinth">
        <p className="kv-text-body-l text-on-karungal text-center max-w-lg">
          {script.c}
        </p>

        <div className="flex items-center justify-center gap-6">
          {hasPrev && (
            <button
              type="button"
              onClick={() => onJumpToKuralNum(narratedKurals[safeIdx - 1])}
              className="w-16 h-16 rounded-kv-bead border border-karungal-line bg-karungal-raised text-on-karungal flex items-center justify-center cursor-pointer"
              aria-label={t.prevKural}
            >
              <ChevronLeft className="w-7 h-7 kv-points" />
            </button>
          )}

          {audioTrack && (
            <button
              type="button"
              onClick={onTogglePlay}
              className={`kv-play kv-play--xl ${
                autoplayBlocked && !isPlaying ? 'animate-pulse ring-4 ring-manjal/50' : ''
              }`}
              aria-label={isPlaying ? t.pauseStory : t.playStory}
            >
              {isPlaying ? <Pause className="w-10 h-10" /> : <Play className="w-10 h-10 kv-points" />}
            </button>
          )}

          {hasNext && (
            <button
              type="button"
              onClick={() => onJumpToKuralNum(narratedKurals[safeIdx + 1])}
              className="w-16 h-16 rounded-kv-bead border border-karungal-line bg-karungal-raised text-on-karungal flex items-center justify-center cursor-pointer"
              aria-label={t.nextKural}
            >
              <ChevronRight className="w-7 h-7 kv-points" />
            </button>
          )}
        </div>

        {narratedKurals.length > 0 && (
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-2" aria-label={`${t.storyOf} ${formatNum(langCode, safeIdx + 1)} / ${formatNum(langCode, narratedKurals.length)}`}>
              {narratedKurals.map((kn, i) => (
                <button
                  key={kn}
                  type="button"
                  onClick={() => onJumpToKuralNum(kn)}
                  aria-label={`${t.kural} ${formatNum(langCode, kn)}`}
                  className={`w-3 h-3 rounded-kv-bead border border-karungal-line ${
                    i === safeIdx ? 'bg-manjal' : 'bg-karungal-raised'
                  }`}
                />
              ))}
            </div>
            <p className="kv-text-caption text-on-karungal-soft text-center">
              {t.autoLoopNote}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
