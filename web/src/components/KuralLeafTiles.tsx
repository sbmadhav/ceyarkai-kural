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

const HOW_TO_SAY_LABELS: Record<string, { show: string; hide: string; tapHint: string }> = {
  'en-US': { show: 'How to say it', hide: 'Hide pronunciation', tapHint: 'Tap any Tamil word to hear it' },
  'ta-IN': { show: 'உச்சரிப்பு', hide: 'உச்சரிப்பை மறை', tapHint: 'எந்தச் சொல்லையும் தொட்டுக் கேளுங்கள்' },
  'mr-IN': { show: 'कसं वाचायचं', hide: 'उच्चार लपवा', tapHint: 'कोणत्याही तमिळ शब्दावर टॅप करून ऐका' },
  'hi-IN': { show: 'कैसे बोलें', hide: 'उच्चारण छिपाएँ', tapHint: 'सुनने के लिए किसी भी तमिल शब्द पर टैप करें' },
};

/**
 * Clean Aged Olai Chuvadi Couplet Card:
 * - Clean 2-line Tamil couplet on aged palm-leaf strips (always dir="ltr"), each word gently tappable to hear it
 * - Crisp kid-simple translation in the chosen language right underneath
 * - Tiny optional "How to say it" toggle for phonetic syllables (no heavy boxed grid clutter)
 */
export const KuralLeafTiles: React.FC<KuralLeafTilesProps> = ({
  kural,
  script,
  langCode,
  onHearKural,
}) => {
  const t = getUiStrings(langCode);
  const labels = HOW_TO_SAY_LABELS[langCode] || HOW_TO_SAY_LABELS['en-US'];
  const [showPronunciation, setShowPronunciation] = useState<boolean>(false);
  const [activeWord, setActiveWord] = useState<string | null>(null);

  const [line1, line2] = useMemo(() => {
    const w1 = kural.l1.trim().split(/\s+/).filter(Boolean);
    const w2 = kural.l2.trim().split(/\s+/).filter(Boolean);
    return [w1, w2];
  }, [kural.l1, kural.l2]);

  const translatedCouplet = (script.ct || script.c || '').trim();
  const phoneticGuide = (script.p || kural.syl || '').trim();

  const speakWord = (word: string) => {
    setActiveWord(word);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(word);
        utter.lang = 'ta-IN';
        utter.rate = 0.82;
        window.speechSynthesis.speak(utter);
        return;
      } catch {
        // fall through to kural audio
      }
    }
    onHearKural?.();
  };

  return (
    <section className="space-y-3" aria-label={t.kural}>
      {/* Aged Olai Chuvadi palm-leaf strip holding the clean 2-line Tamil couplet */}
      <div className="kv-olai-manuscript" dir="ltr">
        <div className="kv-olai-line" role="group" aria-label={t.lineOne}>
          {line1.map((word, idx) => (
            <button
              key={`l1-${idx}`}
              type="button"
              onClick={() => speakWord(word)}
              className={`kv-olai-token ${activeWord === word ? 'is-active' : ''}`}
              lang="ta"
            >
              {word}
            </button>
          ))}
        </div>

        <div className="kv-olai-line" role="group" aria-label={t.lineTwo}>
          {line2.map((word, idx) => (
            <button
              key={`l2-${idx}`}
              type="button"
              onClick={() => speakWord(word)}
              className={`kv-olai-token ${activeWord === word ? 'is-active' : ''}`}
              lang="ta"
            >
              {word}
            </button>
          ))}
        </div>
      </div>

      {/* Crisp kid-friendly translation in the user's chosen language right underneath */}
      {translatedCouplet && (
        <div className="kv-card px-5 py-4 space-y-2">
          <p className="kv-text-body-l text-mai font-semibold">
            {translatedCouplet}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="kv-text-caption text-mai-soft inline-flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-venkalam" />
              <span>{labels.tapHint}</span>
            </span>

            {phoneticGuide && langCode !== 'ta-IN' && (
              <button
                type="button"
                onClick={() => setShowPronunciation((v) => !v)}
                className="kv-btn kv-btn--quiet text-sm"
                aria-expanded={showPronunciation}
              >
                {showPronunciation ? labels.hide : labels.show}
              </button>
            )}
          </div>

          {showPronunciation && phoneticGuide && (
            <p className="kv-text-caption text-mai-soft bg-olai px-3 py-2 rounded-kv-tile border border-line">
              {phoneticGuide}
            </p>
          )}
        </div>
      )}
    </section>
  );
};
