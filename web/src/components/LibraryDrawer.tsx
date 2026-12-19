import React, { useMemo, useState } from 'react';
import { Image as ImageIcon, Search, Volume2, X } from 'lucide-react';
import type { ChapterSummary } from '../types';
import { formatNum, getUiStrings } from '../utils/i18n';

interface LibraryDrawerProps {
  open: boolean;
  onClose: () => void;
  chapters: ChapterSummary[];
  localizedChapterTitles: string[] | null;
  activeChapter: number;
  activeKuralNum: number;
  completedKurals: number[];
  langCode: string;
  onSelectKural: (ch: number, kNum: number) => void;
}

const PICTURE_STORIES = [
  { ch: 1, k: 1, label: 'Kural 1' },
  { ch: 2, k: 11, label: 'Kural 11' },
  { ch: 3, k: 24, label: 'Kural 24' },
  { ch: 3, k: 30, label: 'Kural 30' },
];

/**
 * Kalvettu Library Drawer (Section 7.6):
 * - Opens from the end edge (right in LTR, left in RTL)
 * - Top shelf "Stories with pictures" replaces header featured chips
 * - Each chapter row has a 10-bead progress strip + picture/speaker icons (no 48L/2L/Art/Audio text tags)
 * - Search matches across ALL books (clears book filter while searching, fixes D12)
 */
export const LibraryDrawer: React.FC<LibraryDrawerProps> = ({
  open,
  onClose,
  chapters,
  localizedChapterTitles,
  activeChapter,
  activeKuralNum,
  completedKurals,
  langCode,
  onSelectKural,
}) => {
  const t = getUiStrings(langCode);
  const [bookFilter, setBookFilter] = useState<number>(0);
  const [query, setQuery] = useState<string>('');

  const completedSet = useMemo(() => new Set(completedKurals), [completedKurals]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chapters.filter((c) => {
      // When typing a search query, search across ALL books (fixes D12)
      if (!q && bookFilter !== 0 && c.book !== bookFilter) return false;
      if (!q) return true;
      const locTitle = localizedChapterTitles?.[c.ch - 1] || c.en;
      return `chapter ${c.ch} ${c.en} ${c.ta} ${locTitle} ${c.kStart} ${c.kEnd}`.toLowerCase().includes(q);
    });
  }, [chapters, localizedChapterTitles, bookFilter, query]);

  if (!open) return null;

  return (
    <div className="kv-drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={t.library}>
      <div className="kv-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="p-4 border-b border-line bg-sangu flex items-center justify-between gap-3">
          <h2 className="kv-text-title text-mai">{t.library}</h2>
          <button
            type="button"
            onClick={onClose}
            className="kv-btn min-w-[44px] px-3"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top shelf: Stories with pictures */}
        <div className="p-4 border-b border-line space-y-2 bg-olai-deep">
          <div className="kv-text-label text-mai">{t.storiesWithPictures}</div>
          <div className="flex flex-wrap gap-2">
            {PICTURE_STORIES.map((item) => {
              const selected = activeKuralNum === item.k;
              return (
                <button
                  key={item.k}
                  type="button"
                  onClick={() => {
                    onSelectKural(item.ch, item.k);
                    onClose();
                  }}
                  className={`min-h-[44px] px-3 py-1 rounded-kv-bead border-2 kv-text-label ${
                    selected
                      ? 'bg-manjal text-on-manjal border-mai'
                      : 'bg-sangu text-mai border-line-strong'
                  }`}
                >
                  {t.kural} {formatNum(langCode, item.k)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search + Book filters */}
        <div className="p-4 border-b border-line space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-mai-soft absolute start-3 top-3.5" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full min-h-[44px] ps-10 pe-3 py-2 rounded-kv-tile bg-sangu border border-line-strong text-mai kv-text-body"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              [0, t.allBooks],
              [1, t.bookVirtue],
              [2, t.bookWealth],
              [3, t.bookLove],
            ].map(([num, lbl]) => {
              const active = !query.trim() && bookFilter === Number(num);
              return (
                <button
                  key={String(num)}
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setBookFilter(Number(num));
                  }}
                  className={`min-h-[44px] px-2 py-1 rounded-kv-tile border kv-text-caption ${
                    active
                      ? 'bg-kaavi text-on-kaavi border-kaavi'
                      : 'bg-sangu text-mai border-line-strong'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chapter rows */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filtered.length === 0 ? (
            <div className="kv-card text-center kv-text-body text-mai-soft">
              {t.noChaptersMatch}
            </div>
          ) : (
            filtered.map((c) => {
              const isCurrent = c.ch === activeChapter;
              return (
                <button
                  key={c.ch}
                  type="button"
                  onClick={() => {
                    onSelectKural(c.ch, c.kStart);
                    onClose();
                  }}
                  className={`w-full text-start p-3 rounded-kv-card border-2 space-y-2 ${
                    isCurrent
                      ? 'bg-manjal-wash border-kaavi text-mai'
                      : 'bg-sangu border-line text-mai hover:border-line-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="kv-text-caption text-mai-soft">
                      {t.chapter} {formatNum(langCode, c.ch)} · {formatNum(langCode, c.kStart)}–{formatNum(langCode, c.kEnd)}
                    </span>
                    <div className="flex items-center gap-2 text-venkalam">
                      {c.hasInfographic && (
                        <span title={t.hasPicture} aria-label={t.hasPicture}>
                          <ImageIcon className="w-4 h-4" />
                        </span>
                      )}
                      {c.audioCount > 0 && (
                        <span title={t.hasNarration} aria-label={t.hasNarration}>
                          <Volume2 className="w-4 h-4" />
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="kv-text-verse-m text-mai" lang="ta" dir="ltr">
                    {c.ta}
                  </div>
                  <div className="kv-text-body text-mai-soft">
                    {localizedChapterTitles?.[c.ch - 1] || c.en}
                  </div>

                  {/* 10-bead progress strip */}
                  <div className="flex items-center gap-1 pt-1" aria-hidden="true">
                    {Array.from({ length: 10 }, (_, idx) => {
                      const kNum = c.kStart + idx;
                      const done = completedSet.has(kNum);
                      return (
                        <span
                          key={kNum}
                          className={`w-2.5 h-2.5 rounded-kv-bead border border-line-strong ${
                            done ? 'bg-manjal border-mai' : 'bg-olai'
                          }`}
                        />
                      );
                    })}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
