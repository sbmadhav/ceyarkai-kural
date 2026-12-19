import React, { useMemo, useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { KuralItem, KuralLocaleScript } from '../types';
import { getUiStrings } from '../utils/i18n';

interface KuralLeafTilesProps {
  kural: KuralItem;
  script: KuralLocaleScript;
  langCode: string;
  onHearKural?: () => void;
}

interface WordPair {
  id: string;
  ta: string;
  say: string;
}

function splitSyllables(guide: string, line1Len: number, line2Len: number): [string[], string[]] {
  const cleaned = guide.replace(/\(.*?\)/g, '').trim();
  const parts = cleaned.split(/\s*[/|]\s*/);
  const raw1 = (parts[0] || '').split(/\s+/).filter(Boolean);
  const raw2 = (parts[1] || '').split(/\s+/).filter(Boolean);
  const l1 = Array.from({ length: line1Len }, (_, i) => raw1[i] || '');
  const l2 = Array.from({ length: line2Len }, (_, i) => raw2[i] || '');
  return [l1, l2];
}

/**
 * Kalvettu Palm-Leaf Strips & Word Tiles (Section 6.4):
 * - Always dir="ltr" (Tamil island)
 * - Uses exact l1 / l2 from data (never re-splits the couplet)
 * - Tiles size to their word and wrap; Tamil never clips or breaks mid-word
 * - Selecting a word opens the .kv-gloss row with <bdi lang="ta"> and a 48px "Hear this word" button
 */
export const KuralLeafTiles: React.FC<KuralLeafTilesProps> = ({
  kural,
  script,
  langCode,
  onHearKural,
}) => {
  const t = getUiStrings(langCode);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [line1, line2] = useMemo(() => {
    const w1 = kural.l1.trim().split(/\s+/).filter(Boolean);
    const w2 = kural.l2.trim().split(/\s+/).filter(Boolean);
    const [s1, s2] = splitSyllables(script.p || kural.syl || '', w1.length, w2.length);
    const pairs1: WordPair[] = w1.map((ta, i) => ({ id: `l1-${i}`, ta, say: s1[i] || '' }));
    const pairs2: WordPair[] = w2.map((ta, i) => ({ id: `l2-${i}`, ta, say: s2[i] || '' }));
    return [pairs1, pairs2];
  }, [kural.l1, kural.l2, kural.syl, script.p]);

  const allWords = useMemo(() => [...line1, ...line2], [line1, line2]);
  const selectedWord = allWords.find((w) => w.id === selectedId) || null;

  const speakWord = (word: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(word);
        utter.lang = 'ta-IN';
        utter.rate = 0.85;
        window.speechSynthesis.speak(utter);
        return;
      } catch {
        // fall through to kural audio
      }
    }
    onHearKural?.();
  };

  return (
    <div className="space-y-3">
      <div className="kv-olai-bundle" dir="ltr">
        <div className="kv-leaf kv-olai-strip kv-olai-strip--top" dir="ltr" role="group" aria-label={t.lineOne}>
          <span className="kv-olai-stitch kv-olai-stitch--start kv-olai-stitch--down" aria-hidden="true" />
          <span className="kv-olai-stitch kv-olai-stitch--end kv-olai-stitch--down" aria-hidden="true" />
          {line1.map((w) => (
            <button
              key={w.id}
              type="button"
              className="kv-word kv-olai-word"
              aria-pressed={selectedId === w.id}
              onClick={() => setSelectedId(selectedId === w.id ? null : w.id)}
            >
              <span className="kv-word__ta" lang="ta">
                {w.ta}
              </span>
              {w.say && <span className="kv-word__say">{w.say}</span>}
            </button>
          ))}
        </div>

        <div className="kv-leaf kv-olai-strip kv-olai-strip--bottom" dir="ltr" role="group" aria-label={t.lineTwo}>
          <span className="kv-olai-stitch kv-olai-stitch--start kv-olai-stitch--up" aria-hidden="true" />
          <span className="kv-olai-stitch kv-olai-stitch--end kv-olai-stitch--up" aria-hidden="true" />
          {line2.map((w) => (
            <button
              key={w.id}
              type="button"
              className="kv-word kv-olai-word"
              aria-pressed={selectedId === w.id}
              onClick={() => setSelectedId(selectedId === w.id ? null : w.id)}
            >
              <span className="kv-word__ta" lang="ta">
                {w.ta}
              </span>
              {w.say && <span className="kv-word__say">{w.say}</span>}
            </button>
          ))}
        </div>
      </div>

      {selectedWord && (
        <div className="kv-gloss">
          <button
            type="button"
            onClick={() => speakWord(selectedWord.ta)}
            className="kv-gloss__say"
            aria-label={t.hearThisWord}
          >
            <Volume2 className="w-5 h-5" />
          </button>
          <div className="space-y-0.5 min-w-0">
            <div className="kv-text-label">
              <bdi lang="ta">{selectedWord.ta}</bdi>
              {selectedWord.say ? ` · ${selectedWord.say}` : ''}
            </div>
            <div className="kv-text-caption text-mai-soft">
              {t.hearThisWord}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
