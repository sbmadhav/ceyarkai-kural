import React, { useState } from 'react';
import { BookOpen, Info, Volume2, X } from 'lucide-react';
import type { KuralItem, KuralLocaleScript } from '../types';
import {
  KuralKiliEmblem,
  LotusMedallion,
  SunburstMedallion,
  WisdomLampMedallion,
} from './BrandIcons';

interface LivingInfographicProps {
  kural: KuralItem;
  script: KuralLocaleScript;
  localeLabel: string;
  isRtl: boolean;
  isKuralMoment: boolean;
  compact?: boolean;
  onJumpToKuralAudio?: () => void;
}

interface StoryPin {
  id: 'hook' | 'meaning' | 'moral';
  num: string;
  x: string;
  y: string;
  title: string;
  body: string;
  accent: string;
}

/**
 * Calm, zero-vertigo Illuminated Palm-Leaf Illustration Plate.
 * Displays crisp still Nano Banana artwork framed in Chola brass filigree,
 * with user-triggered Story Pins and a tactile Olai Chuvadi Tamil couplet plaque.
 */
export const LivingInfographic: React.FC<LivingInfographicProps> = ({
  kural,
  script,
  localeLabel,
  isRtl,
  isKuralMoment,
  compact = false,
  onJumpToKuralAudio,
}) => {
  const [activePin, setActivePin] = useState<string | null>(null);

  const hasImage = Boolean(kural.infographic);

  const pins: StoryPin[] = [
    {
      id: 'hook',
      num: '1',
      x: '22%',
      y: '42%',
      title: '1. The Spark',
      body: script.h,
      accent: '#C4841D',
    },
    {
      id: 'meaning',
      num: '2',
      x: '78%',
      y: '54%',
      title: '2. The Wisdom',
      body: script.m,
      accent: '#0E6B78',
    },
    {
      id: 'moral',
      num: '3',
      x: '48%',
      y: '68%',
      title: '3. Takeaway',
      body: script.c,
      accent: '#B8422B',
    },
  ];

  const selectedPin = pins.find((p) => p.id === activePin) || null;

  const renderPinIcon = (id: StoryPin['id']) => {
    if (id === 'hook') return <SunburstMedallion className="w-5 h-5 shrink-0" />;
    if (id === 'meaning') return <WisdomLampMedallion className="w-5 h-5 shrink-0" />;
    return <LotusMedallion className="w-5 h-5 shrink-0" />;
  };

  return (
    <div className="relative w-full max-w-[400px] mx-auto aspect-[9/16] rounded-[2rem] overflow-hidden border-[4px] border-[#D9B46A] shadow-[0_18px_40px_-16px_rgba(68,44,18,0.34)] bg-[#FBF4E4] flex flex-col justify-between">
      {/* Crisp Static Storybook Artwork — zero camera drift, zero vertigo */}
      {hasImage ? (
        <img
          src={kural.infographic!}
          alt={kural.t}
          className="absolute inset-0 w-full h-full object-cover select-none"
          draggable={false}
        />
      ) : (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center"
          style={{
            background: 'linear-gradient(160deg, #FBF4E4 0%, #F1DFB6 55%, #E7C98B 100%)',
          }}
        >
          <div className="mb-4 drop-shadow-md">
            <KuralKiliEmblem className="w-24 h-24" />
          </div>
          <div className="font-display text-xl font-bold text-[#221B16] leading-snug">
            {kural.t}
          </div>
          <div className="mt-3 px-4 py-1.5 rounded-full bg-[#FFFDF7] border border-[#D9B46A] text-[#6E4B1F] text-xs font-bold">
            Illustrated plates ready on #1, #11, #24 &amp; #30
          </div>
        </div>
      )}

      {/* Subtle readability scrims at top & bottom */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-44 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, rgba(34,27,22,0.58) 0%, rgba(34,27,22,0) 100%)' }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-44 pointer-events-none"
        style={{ background: 'linear-gradient(to top, rgba(34,27,22,0.82) 0%, rgba(34,27,22,0) 100%)' }}
      />

      {/* Top Heritage Badge + Olai Chuvadi Tamil Couplet Plaque */}
      <div className="relative z-10 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#221B16]/85 text-[#F7E0A3] border border-[#D9B46A]/60 text-xs font-extrabold tracking-wide shadow-sm">
            <BookOpen className="w-3.5 h-3.5 text-[#F3C969]" />
            Kural #{kural.n}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#FFFDF7]/92 text-[#0E6B78] border border-[#D9B46A] text-[11px] font-extrabold">
            {localeLabel}
          </span>
        </div>

        <button
          onClick={onJumpToKuralAudio}
          className={`w-full text-center rounded-2xl px-3.5 py-2.5 transition-colors duration-200 shadow-lg ${
            isKuralMoment
              ? 'bg-[#F3C969] border-2 border-[#FFFDF7] ring-2 ring-[#B8422B]/50'
              : 'olai-plaque hover:border-[#B8422B]'
          }`}
        >
          <div className="flex items-center justify-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#8C4A1C]">
            <Volume2 className="w-3 h-3" />
            {isKuralMoment ? 'Reciting Classical Tamil Couplet' : 'Olai Chuvadi · Tap to Hear Tamil'}
          </div>
          <div className="font-tamil text-[14px] sm:text-[15px] font-bold text-[#221B16] leading-snug mt-1">
            {kural.l1}
            <br />
            {kural.l2}
          </div>
          {!compact && (
            <div className="text-[11px] font-mono text-[#5C4938] mt-1 truncate">
              {script.p || kural.syl}
            </div>
          )}
        </button>
      </div>

      {/* Calm, Tap-Triggered Story Discovery Pins (no pulsing rings) */}
      {!compact && (
        <div className="relative z-10 flex-1">
          {pins.map((pin) => {
            const isSelected = activePin === pin.id;
            return (
              <button
                key={pin.id}
                onClick={() => setActivePin(isSelected ? null : pin.id)}
                style={{ left: pin.x, top: pin.y, borderColor: pin.accent }}
                className={`tactile-btn absolute -translate-x-1/2 -translate-y-1/2 h-9 px-2.5 rounded-full border-2 flex items-center gap-1 shadow-md ${
                  isSelected
                    ? 'bg-[#221B16] text-[#FBF4E4]'
                    : 'bg-[#FFFDF7]/95 text-[#221B16] hover:bg-[#FFF8E7]'
                }`}
                aria-label={pin.title}
              >
                {renderPinIcon(pin.id)}
                <span className="text-[11px] font-extrabold">{pin.num}</span>
              </button>
            );
          })}

          {selectedPin && (
            <div
              dir={isRtl ? 'rtl' : 'ltr'}
              className="absolute inset-x-3 bottom-2 z-20 rounded-2xl p-3.5 bg-[#FFFDF7]/98 border-2 border-[#0E6B78] shadow-2xl space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#0E6B78] inline-flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" />
                  {selectedPin.title}
                </span>
                <button
                  onClick={() => setActivePin(null)}
                  className="p-1 rounded-lg hover:bg-[#F6EAD0]"
                  aria-label="Close note"
                >
                  <X className="w-3.5 h-3.5 text-[#5C4938]" />
                </button>
              </div>
              <p className="text-xs font-semibold text-[#221B16] leading-relaxed">{selectedPin.body}</p>
            </div>
          )}
        </div>
      )}

      {/* Bottom Takeaway Scroll */}
      <div className="relative z-10 p-3.5" dir={isRtl ? 'rtl' : 'ltr'}>
        <div className="rounded-2xl px-3.5 py-2.5 bg-[#221B16]/88 border border-[#D9B46A]/45 text-[#FFFDF7] shadow-lg">
          <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wider text-[#F3C969] mb-0.5">
            <span>Thiruvalluvar · Sangam Wisdom</span>
            <span>{hasImage ? 'Tap Pins 1–3' : 'Storybook Plate'}</span>
          </div>
          <p className="text-xs font-semibold leading-snug text-[#FFF9EB]">{script.c}</p>
        </div>
      </div>
    </div>
  );
};
