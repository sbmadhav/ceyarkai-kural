import React from 'react';

interface IconProps {
  className?: string;
  filled?: boolean;
}

/**
 * Custom Kalvettu Heritage Icon Set:
 * - 24x24 grid, 2px stroke, round caps/joins, currentColor only (zero hardcoded hex)
 * - Grounded in Tamil heritage motifs from the Kalvettu design system:
 *   Olai Chuvadi (palm leaves), Kolam (pulli loops), Ezhuthani (stylus),
 *   Yaazh (Sangam harp), Agal Vilakku (clay lamp), and Thamarai (lotus).
 */

/** Feed / For You: Stacked Olai Chuvadi palm-leaf reel with center cord dot */
export const OlaiFeedIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M4 9.5C7 6.5 17 6.5 20 9.5C17 12.5 7 12.5 4 9.5Z" />
    <path d="M5 14C8.5 16.5 15.5 16.5 19 14" />
    <path d="M6.5 18C9.5 20 14.5 20 17.5 18" />
    <circle cx="9" cy="9.5" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="15" cy="9.5" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

/** Explore Topics: 4-loop Tamil Pulli Kolam star */
export const KolamExploreIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M12 3C15 6 15 9 12 12C9 9 9 6 12 3Z" />
    <path d="M12 21C15 18 15 15 12 12C9 15 9 18 12 21Z" />
    <path d="M3 12C6 9 9 9 12 12C9 15 6 15 3 12Z" />
    <path d="M21 12C18 9 15 9 12 12C15 15 18 15 21 12Z" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);

/** All 133 Chapters / Library: Three-book Olai Chuvadi bundle (Aram, Porul, Inbam) */
export const ThreeBooksIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <rect x="4" y="4" width="4" height="14" rx="2" />
    <rect x="10" y="3" width="4" height="15" rx="2" />
    <rect x="16" y="5" width="4" height="13" rx="2" />
    <path d="M3 21H21" />
  </svg>
);

/** Create / Remix: Ezhuthani (ancient Tamil palm-leaf writing stylus) + spark */
export const StylusRemixIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M19.5 4.5L7.5 16.5L5 19L7.5 16.5" />
    <path d="M16.5 4.5C18 3 20.5 3 20.5 5.5C20.5 7 19.5 7.5 18.5 8.5L9.5 17.5L4.5 19.5L6.5 14.5L16.5 4.5Z" />
    <path d="M6 5V8M4.5 6.5H7.5" />
  </svg>
);

/** Listen: Ancient Sangam Yaazh / warm temple sound waves */
export const YaazhListenIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M5 17C5 19 7 20 10 20C14 20 17 17 17 12C17 7.5 14.5 4 11 4C8.5 4 7 5.5 7 7.5C7 9.2 8.2 10 9.5 10" />
    <path d="M9 19.5V8.5M12 19V7M15 16.5V8.5" />
    <path d="M20 9.5C21 11 21 13 20 14.5" />
  </svg>
);

/** Saved: Sacred Thamarai (Lotus blossom) */
export const LotusSavedIcon: React.FC<IconProps> = ({ className = 'w-5 h-5', filled = false }) => (
  <svg viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M12 4C9.5 7.5 9.5 12 12 15.5C14.5 12 14.5 7.5 12 4Z" />
    <path d="M12 15.5C8 14.5 5 11.5 4 8C7.5 8.5 10.5 11 12 15.5Z" />
    <path d="M12 15.5C16 14.5 19 11.5 20 8C16.5 8.5 13.5 11 12 15.5Z" />
    <path d="M5 18.5C8.5 20 15.5 20 19 18.5" />
  </svg>
);

/** Like / Appreciate: 5-petal Kalvettu Mallipoo (Jasmine blossom) */
export const JasmineLikeIcon: React.FC<IconProps> = ({ className = 'w-5 h-5', filled = false }) => (
  <svg viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <ellipse cx="12" cy="6.5" rx="2.6" ry="4.4" />
    <ellipse cx="12" cy="6.5" rx="2.6" ry="4.4" transform="rotate(72 12 12)" />
    <ellipse cx="12" cy="6.5" rx="2.6" ry="4.4" transform="rotate(144 12 12)" />
    <ellipse cx="12" cy="6.5" rx="2.6" ry="4.4" transform="rotate(216 12 12)" />
    <ellipse cx="12" cy="6.5" rx="2.6" ry="4.4" transform="rotate(288 12 12)" />
    <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
  </svg>
);

/** Streak / Bedtime Lamp: Traditional Tamil Agal Vilakku (Clay Oil Lamp) */
export const AgalLampIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M12 3C12 3 15 6.2 15 8.5A3 3 0 0 1 9 8.5C9 6.2 12 3 12 3Z" />
    <path d="M4 13.5H20L17.5 18.5C16.8 19.5 15.6 20 14.3 20H9.7C8.4 20 7.2 19.5 6.5 18.5L4 13.5Z" />
    <path d="M8 13.5C9.5 14.8 14.5 14.8 16 13.5" />
  </svg>
);

/** Share: Outbound scroll arc (uses kv-points to mirror cleanly in RTL) */
export const KalvettuShareIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`kv-points ${className}`} aria-hidden="true">
    <path d="M14 5L20 11L14 17" />
    <path d="M20 11H11C6.8 11 4 13.5 4 18" />
  </svg>
);
