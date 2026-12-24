import React, { useMemo, useState } from 'react';
import { Search, Volume2 } from 'lucide-react';
import type { LocaleMeta } from '../types';
import { OlaiFeedIcon } from './KalvettuIcons';

interface LanguageSplashProps {
  locales: LocaleMeta[];
  audioCodes: string[];
  onSelect: (code: string) => void;
}

const FEATURED_CODES = [
  'en-US',
  'ta-IN',
  'hi-IN',
  'mr-IN',
  'te-IN',
  'kn-IN',
  'ml-IN',
  'es-US',
  'fr-FR',
  'ar-XA',
  'cmn-CN',
  'ja-JP',
];

export const LanguageSplash: React.FC<LanguageSplashProps> = ({
  locales,
  audioCodes,
  onSelect,
}) => {
  const [query, setQuery] = useState('');
  const audioSet = useMemo(() => new Set(audioCodes), [audioCodes]);

  const featuredLocales = useMemo(() => {
    const byCode = new Map(locales.map((l) => [l.code, l]));
    return FEATURED_CODES.map((code) => byCode.get(code)).filter(
      (l): l is LocaleMeta => Boolean(l)
    );
  }, [locales]);

  const filteredLocales = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return locales;
    return locales.filter((l) =>
      `${l.nat} ${l.en} ${l.code} ${l.region}`.toLowerCase().includes(q)
    );
  }, [locales, query]);

  const isSearching = query.trim().length > 0;

  return (
    <div
      className="kv-foreground min-h-dvh w-full bg-olai text-mai flex flex-col items-center px-4 py-8 sm:py-12"
      role="main"
      aria-label="Choose language"
    >
      <div className="w-full max-w-2xl mx-auto flex flex-col gap-6">
        {/* Warm Kalvettu Emblem + Heading */}
        <header className="flex flex-col items-center text-center gap-3">
          <div className="w-14 h-14 rounded-kv-card bg-manjal text-on-manjal border-2 border-mai grid place-items-center shadow-lift">
            <OlaiFeedIcon className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h1 className="kv-text-title text-mai">Thirukkural for Kids</h1>
            <p className="kv-text-body text-mai-soft">
              Pick your language to start listening
            </p>
          </div>
        </header>

        {/* Featured 12 Languages (1-tap entry for 90% of families) */}
        {!isSearching && featuredLocales.length > 0 && (
          <section aria-label="Featured languages" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {featuredLocales.map((loc) => {
              const hasAudio = audioSet.has(loc.code);
              return (
                <button
                  key={loc.code}
                  type="button"
                  onClick={() => onSelect(loc.code)}
                  className="min-h-[68px] px-3.5 py-3 rounded-kv-card bg-sangu border-2 border-line hover:border-manjal hover:bg-olai-deep text-start flex items-center justify-between gap-2 transition-colors cursor-pointer shadow-lift"
                >
                  <span className="min-w-0 flex flex-col gap-0.5">
                    <span
                      className="kv-text-label text-mai leading-snug break-words"
                      dir={loc.rtl ? 'rtl' : 'ltr'}
                      lang={loc.code}
                    >
                      {loc.nat}
                    </span>
                    <span className="kv-text-caption text-mai-soft break-words">
                      {loc.en}
                    </span>
                  </span>
                  {hasAudio && (
                    <Volume2
                      className="w-4 h-4 text-manjal shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </section>
        )}

        {/* Search + All 48 Languages */}
        <section aria-label="All 48 languages" className="space-y-3 pt-1">
          <div className="relative">
            <Search
              className="w-4 h-4 text-mai-soft absolute start-3.5 top-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search all 48 languages"
              aria-label="Search all 48 languages"
              className="w-full min-h-[44px] ps-10 pe-4 py-2 rounded-kv-tile bg-sangu border border-line-strong text-mai kv-text-body"
            />
          </div>

          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="kv-text-label text-mai-soft">
              All {locales.length} languages
            </h2>
          </div>

          {filteredLocales.length === 0 ? (
            <div className="kv-card text-center kv-text-body text-mai-soft py-6">
              No matching languages
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pb-4">
              {filteredLocales.map((loc) => {
                const hasAudio = audioSet.has(loc.code);
                return (
                  <button
                    key={loc.code}
                    type="button"
                    onClick={() => onSelect(loc.code)}
                    className="min-h-[52px] px-3 py-2 rounded-kv-tile bg-sangu border border-line hover:border-manjal hover:bg-olai-deep text-start flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span className="min-w-0 flex flex-col">
                      <span
                        className="kv-text-caption font-semibold text-mai leading-snug break-words"
                        dir={loc.rtl ? 'rtl' : 'ltr'}
                        lang={loc.code}
                      >
                        {loc.nat}
                      </span>
                      <span className="kv-text-caption text-mai-soft break-words">
                        {loc.en}
                      </span>
                    </span>
                    {hasAudio && (
                      <Volume2
                        className="w-3.5 h-3.5 text-venkalam shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
