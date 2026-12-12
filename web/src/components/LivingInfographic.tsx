import React, { useState } from 'react';
import { Clapperboard, Film, Image as ImageIcon, Info, Lightbulb, Sparkles, Star, X } from 'lucide-react';
import type { KuralItem, KuralLocaleScript } from '../types';
import { KuralKiliEmblem } from './BrandIcons';

interface LivingInfographicProps {
  kural: KuralItem;
  script: KuralLocaleScript;
  localeLabel: string;
  isRtl: boolean;
  isKuralMoment: boolean;
  compact?: boolean;
  onJumpToKuralAudio?: () => void;
}

interface Hotspot {
  id: 'hook' | 'meaning' | 'moral';
  x: string;
  y: string;
  title: string;
  body: string;
  accent: string;
}

export const LivingInfographic: React.FC<LivingInfographicProps> = ({
  kural,
  script,
  localeLabel,
  isRtl,
  isKuralMoment,
  compact = false,
  onJumpToKuralAudio,
}) => {
  const [mediaMode, setMediaMode] = useState<'motion' | 'still'>('motion');
  const [activeHotspot, setActiveHotspot] = useState<string | null>(null);

  const hasVideo = Boolean(kural.infographicVideo);
  const hasImage = Boolean(kural.infographic);

  const hotspots: Hotspot[] = [
    {
      id: 'hook',
      x: '24%',
      y: '37%',
      title: 'The Story Spark',
      body: script.h,
      accent: '#FFB703',
    },
    {
      id: 'meaning',
      x: '76%',
      y: '55%',
      title: 'What It Means',
      body: script.m,
      accent: '#118AB2',
    },
    {
      id: 'moral',
      x: '48%',
      y: '72%',
      title: 'Life Superpower',
      body: script.c,
      accent: '#06D6A0',
    },
  ];

  const selectedSpot = hotspots.find((h) => h.id === activeHotspot) || null;

  const renderHotspotIcon = (id: Hotspot['id']) => {
    if (id === 'hook') return <Clapperboard className="w-4 h-4 text-amber-700" />;
    if (id === 'meaning') return <Lightbulb className="w-4 h-4 text-[#118AB2]" />;
    return <Star className="w-4 h-4 text-emerald-700 fill-emerald-500" />;
  };

  return (
    <div className="relative w-full max-w-[390px] mx-auto aspect-[9/16] rounded-[2.4rem] overflow-hidden border-[5px] border-[#FFD166] shadow-[0_24px_60px_-15px_rgba(17,138,178,0.35)] bg-[#FFF8E7] flex flex-col justify-between group">
      {/* Living Media Layer */}
      {hasVideo && mediaMode === 'motion' ? (
        <video
          key={kural.infographicVideo}
          src={kural.infographicVideo!}
          poster={kural.infographic || undefined}
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : hasImage ? (
        <img
          src={kural.infographic!}
          alt={kural.t}
          className={`absolute inset-0 w-full h-full object-cover ${
            mediaMode === 'motion' ? 'animate-ken-burns' : ''
          }`}
        />
      ) : (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center"
          style={{
            background: `linear-gradient(155deg, ${kural.pal[0] || '#FFD166'}, ${kural.pal[1] || '#118AB2'}, ${kural.pal[2] || '#EF476F'})`,
          }}
        >
          <div className="mb-4 animate-float-slow drop-shadow-xl">
            <KuralKiliEmblem className="w-24 h-24" />
          </div>
          <div className="font-display text-xl font-bold text-white drop-shadow-md leading-snug">
            {kural.t}
          </div>
          <div className="mt-3 px-3.5 py-1.5 rounded-full bg-white/25 backdrop-blur text-white text-xs font-bold">
            Select #1, #11, #24, or #30 for Living Nano Banana Art
          </div>
        </div>
      )}

      {/* Top & bottom readability scrims */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-44 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, rgba(255,248,231,0.88) 0%, rgba(255,248,231,0) 100%)' }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-44 pointer-events-none"
        style={{ background: 'linear-gradient(to top, rgba(26,31,54,0.72) 0%, rgba(26,31,54,0) 100%)' }}
      />

      {/* Top Bar + Golden Olai Chuvadi Scroll */}
      <div className="relative z-10 p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFD166] text-slate-900 text-xs font-extrabold shadow-sm">
            <Sparkles className="w-3.5 h-3.5" />
            Kural #{kural.n}
          </span>

          {(hasVideo || hasImage) && (
            <div className="inline-flex items-center p-0.5 rounded-full bg-white/92 backdrop-blur border border-[#EED7A1] shadow-sm">
              <button
                onClick={() => setMediaMode('motion')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-colors ${
                  mediaMode === 'motion' ? 'bg-[#118AB2] text-white' : 'text-slate-600'
                }`}
              >
                <Film className="w-3 h-3" />
                Living
              </button>
              <button
                onClick={() => setMediaMode('still')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-colors ${
                  mediaMode === 'still' ? 'bg-[#118AB2] text-white' : 'text-slate-600'
                }`}
              >
                <ImageIcon className="w-3 h-3" />
                Still
              </button>
            </div>
          )}
        </div>

        <button
          onClick={onJumpToKuralAudio}
          className={`w-full text-center rounded-2xl px-3.5 py-2.5 border-2 transition-all duration-300 shadow-lg ${
            isKuralMoment
              ? 'bg-[#FFD166] border-white scale-[1.03] shadow-[0_0_28px_rgba(255,209,102,0.95)]'
              : 'bg-[#FFF8E7]/94 border-[#F3D99B] hover:border-[#118AB2]'
          }`}
        >
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
            {isKuralMoment ? 'Reciting Canonical Tamil Couplet' : 'Olai Chuvadi · Tap to Hear Tamil Couplet'}
          </div>
          <div className="font-tamil text-sm sm:text-[15px] font-extrabold text-slate-900 leading-snug mt-0.5">
            {kural.l1}
            <br />
            {kural.l2}
          </div>
          {!compact && (
            <div className="text-[11px] font-mono text-slate-600 mt-1 truncate">
              {script.p || kural.syl}
            </div>
          )}
        </button>
      </div>

      {/* Interactive Vector Infographic Hotspots */}
      {!compact && (
        <div className="relative z-10 flex-1">
          {hotspots.map((spot) => (
            <button
              key={spot.id}
              onClick={() => setActiveHotspot(activeHotspot === spot.id ? null : spot.id)}
              style={{ left: spot.x, top: spot.y, borderColor: spot.accent }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 border-2 shadow-lg flex items-center justify-center hover:scale-110 transition-transform"
              aria-label={spot.title}
            >
              <span className="hotspot-ring absolute inset-0 rounded-full" style={{ background: spot.accent }} />
              <span className="relative z-10">{renderHotspotIcon(spot.id)}</span>
            </button>
          ))}

          {selectedSpot && (
            <div
              dir={isRtl ? 'rtl' : 'ltr'}
              className="absolute inset-x-3 bottom-2 z-20 rounded-2xl p-3.5 bg-[#FFF8E7]/97 backdrop-blur-md border-2 border-[#118AB2] shadow-2xl space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#118AB2] inline-flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" />
                  {selectedSpot.title}
                </span>
                <button
                  onClick={() => setActiveHotspot(null)}
                  className="p-1 rounded-lg hover:bg-amber-100"
                  aria-label="Close hotspot"
                >
                  <X className="w-3.5 h-3.5 text-slate-600" />
                </button>
              </div>
              <p className="text-xs font-semibold text-slate-800 leading-relaxed">{selectedSpot.body}</p>
            </div>
          )}
        </div>
      )}

      {/* Bottom Closing Takeaway Ribbon */}
      <div className="relative z-10 p-3.5" dir={isRtl ? 'rtl' : 'ltr'}>
        <div className="rounded-2xl px-3.5 py-2.5 bg-slate-900/82 backdrop-blur-md border border-white/20 text-white shadow-xl">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#FFD166] mb-0.5">
            <span>{localeLabel}</span>
            <span className="opacity-85">{hasVideo ? 'Living Motion Loop' : 'Storybook Card'}</span>
          </div>
          <p className="text-xs font-bold leading-snug">{script.c}</p>
        </div>
      </div>
    </div>
  );
};
