import React from 'react';
import { Bookmark, CheckCircle2, Play, Trash2 } from 'lucide-react';
import type { SavedKuralEntry } from '../utils/offlineSave';
import { cleanDisplayTitle, formatNum, getReelStrings, getUiStrings } from '../utils/i18n';

export interface SavedViewProps {
  saved: SavedKuralEntry[];
  langCode: string;
  onOpenKural: (ch: number, n: number) => void;
  onRemove: (n: number) => void;
}

export const SavedView: React.FC<SavedViewProps> = ({
  saved,
  langCode,
  onOpenKural,
  onRemove,
}) => {
  const t = getUiStrings(langCode);
  const r = getReelStrings(langCode);

  return (
    <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 pt-6 pb-24 lg:pb-8 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-kv-tile bg-manjal-wash text-kaavi border border-line">
            <Bookmark className="w-5 h-5" />
          </span>
          <div className="text-start">
            <h1 className="kv-text-title text-mai">{r.navSaved}</h1>
            <p className="kv-text-caption text-mai-soft">
              {formatNum(langCode, saved.length)} {t.kuralsDone} · {r.offlineReady}
            </p>
          </div>
        </div>
      </header>

      {saved.length === 0 ? (
        <section className="kv-card p-8 sm:p-10 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-kv-bead bg-olai-deep border border-line flex items-center justify-center text-venkalam">
            <Bookmark className="w-7 h-7" />
          </div>
          <h2 className="kv-text-title text-mai">{r.navSaved}</h2>
          <p className="kv-text-body text-mai-soft max-w-[38ch] mx-auto">
            {r.noSavedYet}
          </p>
        </section>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {saved.map((entry) => {
            const displayTitle = cleanDisplayTitle(entry.title);
            return (
              <li key={entry.n} className="kv-card p-3 sm:p-4 flex gap-3 items-stretch">
                <button
                  type="button"
                  onClick={() => onOpenKural(entry.ch, entry.n)}
                  className="group relative shrink-0 w-24 sm:w-28 aspect-[9/16] rounded-kv-tile overflow-hidden border border-line bg-olai-deep cursor-pointer"
                  aria-label={`${t.playStory} ${t.kural} ${formatNum(langCode, entry.n)}`}
                >
                  {entry.infographic ? (
                    <img
                      src={entry.infographic}
                      alt={displayTitle}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-karungal text-manjal kv-text-label font-semibold">
                      #{formatNum(langCode, entry.n)}
                    </div>
                  )}
                  <span
                    className="absolute inset-0 flex items-center justify-center bg-karungal/30"
                    aria-hidden="true"
                  >
                    <span className="w-9 h-9 rounded-kv-bead bg-manjal text-on-manjal border border-mai flex items-center justify-center shadow-lift">
                      <Play className="w-4 h-4 fill-current" />
                    </span>
                  </span>
                </button>

                <div className="flex-1 min-w-0 flex flex-col justify-between gap-2 text-start">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-kv-bead bg-olai-deep border border-line kv-text-caption font-semibold text-mai">
                          {t.kural} #{formatNum(langCode, entry.n)}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-kv-bead bg-manjal-wash text-mai kv-text-caption font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5 text-patina" />
                          <span>{r.offlineReady}</span>
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemove(entry.n)}
                        className="kv-btn kv-btn--quiet min-w-[36px] min-h-[36px] px-2 py-1 text-mai-soft"
                        aria-label={`${t.close} ${t.kural} ${formatNum(langCode, entry.n)}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenKural(entry.ch, entry.n)}
                      className="block w-full text-start cursor-pointer space-y-1"
                    >
                      <h2 className="kv-text-body font-semibold text-mai">
                        {displayTitle}
                      </h2>
                      <p className="kv-text-verse-m text-mai" lang="ta" dir="ltr">
                        {entry.l1}
                        <br />
                        {entry.l2}
                      </p>
                    </button>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenKural(entry.ch, entry.n)}
                      className="kv-btn kv-btn--primary w-full"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>{t.playStory}</span>
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
