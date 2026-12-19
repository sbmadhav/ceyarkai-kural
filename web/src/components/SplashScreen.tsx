import React from 'react';
import { Globe } from 'lucide-react';
import { BookMarkIcon } from './BookMarkIcon';
import { formatNum, getUiStrings } from '../utils/i18n';

interface SplashScreenProps {
  activeLang: string;
  activeLangNative: string;
  onBegin: () => void;
  onOpenLanguage: () => void;
}

/**
 * Kalvettu Splash Screen (Section 7.1):
 * - Night theme, karungal ground, 71.4% figure / 28.6% plinth split
 * - Start side: திருக்குறள், display-xl title, one line, Begin (primary) & Language button
 * - End side: two palm-leaf strips holding Kural 1 with Madhav's splash-only break:
 *     Line 1: அகர முதல எழுத்தெல்லாம்
 *     Line 2: ஆதி பகவன் முதற்றே உலகு.
 * - Plinth: plinth rule, three book blocks proportioned 38 : 70 : 25, closing line
 * - Stops cleanly under prefers-reduced-motion; tap anywhere or Begin skips
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({
  activeLang,
  activeLangNative,
  onBegin,
  onOpenLanguage,
}) => {
  const t = getUiStrings(activeLang);

  return (
    <div className="kv-splash" role="dialog" aria-label={t.appName}>
      <div className="kv-splash__figure">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Start side: visible from frame 1 */}
          <div className="lg:col-span-6 space-y-6">
            <div className="flex items-center gap-3 text-manjal">
              <BookMarkIcon className="w-6 h-6" />
              <span className="kv-text-verse-m" lang="ta" dir="ltr">
                திருக்குறள்
              </span>
            </div>

            <h1 className="kv-text-display-m sm:kv-text-display-l lg:kv-text-display-xl text-on-karungal">
              {t.appName}
            </h1>

            <p className="kv-text-body-l text-on-karungal-soft max-w-xl">
              {t.splashSub}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onBegin}
                className="kv-btn kv-btn--primary"
              >
                {t.begin}
              </button>

              <button
                type="button"
                onClick={onOpenLanguage}
                className="kv-btn border-karungal-line text-on-karungal"
              >
                <Globe className="w-4 h-4" />
                <span>{activeLangNative}</span>
              </button>
            </div>
          </div>

          {/* End side: two palm-leaf strips with pixel-aligned grid stack for incise -> ink sweep */}
          <div className="lg:col-span-6 space-y-4" dir="ltr" lang="ta">
            <div className="kv-splash__leaf kv-leaf-in">
              <div className="kv-splash__text-stack">
                <p className="kv-splash__cut kv-cut" style={{ animationDelay: '0.7s' }}>
                  அகர முதல எழுத்தெல்லாம்
                </p>
                <p
                  className="kv-splash__ink kv-ink"
                  style={{ animationDelay: '1.6s' }}
                  aria-hidden="true"
                >
                  அகர முதல எழுத்தெல்லாம்
                </p>
              </div>
            </div>

            <div className="kv-splash__leaf kv-leaf-in" style={{ animationDelay: '0.2s' }}>
              <div className="kv-splash__text-stack">
                <p className="kv-splash__cut kv-cut" style={{ animationDelay: '0.9s' }}>
                  ஆதி பகவன் முதற்றே உலகு.
                </p>
                <p
                  className="kv-splash__ink kv-ink"
                  style={{ animationDelay: '1.9s' }}
                  aria-hidden="true"
                >
                  ஆதி பகவன் முதற்றே உலகு.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Plinth (28.6%): plinth rule + 3 book blocks (38 : 70 : 25) + statue proportion line */}
      <div className="kv-splash__plinth">
        <div className="w-full max-w-6xl mx-auto space-y-4">
          <div className="kv-plinth kv-plinth--stone" />

          <div className="flex items-end gap-2 w-full">
            <div
              className="kv-rise rounded-kv-leaf bg-karungal-raised border border-karungal-line p-3 text-start"
              style={{ flex: '38 1 0', animationDelay: '3.0s' }}
            >
              <div className="kv-text-label text-manjal">{formatNum(activeLang, 38)}</div>
              <div className="kv-text-caption text-on-karungal-soft">{t.bookVirtue}</div>
            </div>
            <div
              className="kv-rise rounded-kv-leaf bg-karungal-raised border border-karungal-line p-3 text-start"
              style={{ flex: '70 1 0', animationDelay: '3.15s' }}
            >
              <div className="kv-text-label text-manjal">{formatNum(activeLang, 70)}</div>
              <div className="kv-text-caption text-on-karungal-soft">{t.bookWealth}</div>
            </div>
            <div
              className="kv-rise rounded-kv-leaf bg-karungal-raised border border-karungal-line p-3 text-start"
              style={{ flex: '25 1 0', animationDelay: '3.3s' }}
            >
              <div className="kv-text-label text-manjal">{formatNum(activeLang, 25)}</div>
              <div className="kv-text-caption text-on-karungal-soft">{t.bookLove}</div>
            </div>
          </div>

          <p
            className="kv-cut kv-text-caption text-on-karungal-soft"
            style={{ animationDelay: '3.6s' }}
          >
            {t.splashPlinth}
          </p>
        </div>
      </div>
    </div>
  );
};
