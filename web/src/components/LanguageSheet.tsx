import React, { useMemo } from 'react';
import { Volume2, X } from 'lucide-react';
import type { LocaleMeta } from '../types';
import { getUiStrings } from '../utils/i18n';

interface LanguageSheetProps {
  open: boolean;
  onClose: () => void;
  locales: LocaleMeta[];
  availableCodes: string[];
  audioCodes: string[];
  activeLang: string;
  onSelect: (code: string) => void;
}

/**
 * Kalvettu Language Sheet (Section 6.2):
 * Replaces the 48-option native <select>.
 * Groups languages by region/script, displays each in its own name,
 * and marks narrated languages with a speaker icon and accessible label.
 */
export const LanguageSheet: React.FC<LanguageSheetProps> = ({
  open,
  onClose,
  locales,
  availableCodes,
  audioCodes,
  activeLang,
  onSelect,
}) => {
  const t = getUiStrings(activeLang);

  const grouped = useMemo(() => {
    const availSet = new Set(availableCodes);
    const groups = new Map<string, LocaleMeta[]>();
    for (const loc of locales) {
      if (!availSet.has(loc.code)) continue;
      const key = loc.region || 'Other';
      const arr = groups.get(key) || [];
      arr.push(loc);
      groups.set(key, arr);
    }
    return Array.from(groups.entries());
  }, [locales, availableCodes]);

  if (!open) return null;

  const audioSet = new Set(audioCodes);

  return (
    <div className="kv-sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={t.chooseLanguage}>
      <div
        className="kv-card w-full max-w-2xl max-h-[85dvh] flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
          <h2 className="kv-text-title text-mai">{t.chooseLanguage}</h2>
          <button
            type="button"
            onClick={onClose}
            className="kv-btn min-w-[44px] px-3"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-6 pe-1">
          {grouped.map(([region, list]) => (
            <div key={region} className="space-y-2">
              <h3 className="kv-text-label text-mai-soft">{region}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {list.map((loc) => {
                  const selected = loc.code === activeLang;
                  const hasAudio = audioSet.has(loc.code);
                  return (
                    <button
                      key={loc.code}
                      type="button"
                      onClick={() => {
                        onSelect(loc.code);
                        onClose();
                      }}
                      aria-pressed={selected}
                      className={`min-h-[48px] px-3 py-2 rounded-kv-tile border-2 text-start flex items-center justify-between gap-2 transition-colors ${
                        selected
                          ? 'bg-manjal text-on-manjal border-mai'
                          : 'bg-sangu text-mai border-line hover:border-line-strong'
                      }`}
                    >
                      <span className="flex flex-col">
                        <span className="kv-text-label" dir={loc.rtl ? 'rtl' : 'ltr'}>
                          {loc.nat}
                        </span>
                        <span className={`kv-text-caption ${selected ? 'text-on-manjal' : 'text-mai-soft'}`}>
                          {loc.en}
                        </span>
                      </span>
                      {hasAudio && (
                        <span
                          className="shrink-0"
                          title={t.hasNarration}
                          aria-label={t.hasNarration}
                        >
                          <Volume2 className="w-4 h-4" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
