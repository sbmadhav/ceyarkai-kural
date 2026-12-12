import React from 'react';

interface IconProps {
  className?: string;
}

/** Custom illustrated Kural Kili (emerald parakeet + golden palm-leaf) brand crest */
export const KuralKiliEmblem: React.FC<IconProps> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="kk-bg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFE082" />
        <stop offset="1" stopColor="#F59E0B" />
      </linearGradient>
      <linearGradient id="kk-wing" x1="20" y1="22" x2="46" y2="48" gradientUnits="userSpaceOnUse">
        <stop stopColor="#10B981" />
        <stop offset="1" stopColor="#0E7490" />
      </linearGradient>
    </defs>
    <rect x="3" y="3" width="58" height="58" rx="18" fill="url(#kk-bg)" stroke="#FFFFFF" strokeWidth="3" />
    {/* Golden Olai Chuvadi ribbon */}
    <path d="M13 43 C24 38, 40 38, 51 43 C47 50, 17 50, 13 43 Z" fill="#FFF8E7" opacity="0.92" />
    {/* Stylized Parakeet Body */}
    <path d="M23 39 C20 26, 29 15, 41 18 C46 19, 48 24, 45 29 C42 35, 34 40, 23 39 Z" fill="url(#kk-wing)" />
    {/* Wing highlight */}
    <path d="M27 35 C29 27, 36 23, 42 25 C39 32, 33 36, 27 35 Z" fill="#34D399" opacity="0.85" />
    {/* Coral beak */}
    <path d="M44 21 C49 21, 51 24, 48 27 C46 27, 44 25, 44 21 Z" fill="#EF476F" />
    {/* Eye */}
    <circle cx="39.5" cy="22.5" r="2.1" fill="#0F172A" />
    <circle cx="40.2" cy="21.9" r="0.7" fill="#FFFFFF" />
    {/* Starburst accent */}
    <path d="M18 15 L19.5 19 L23.5 20.5 L19.5 22 L18 26 L16.5 22 L12.5 20.5 L16.5 19 Z" fill="#FFFBEB" />
  </svg>
);

/** Custom Golden Cornerstone Block Icon (Kural #1) */
export const GoldenBlockIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M12 3 L20 7.5 V16.5 L12 21 L4 16.5 V7.5 L12 3 Z" fill="#FFD166" stroke="#B45309" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M12 3 V12 M12 12 L20 7.5 M12 12 L4 7.5" stroke="#B45309" strokeWidth="1.4" strokeLinejoin="round" />
    <circle cx="12" cy="12" r="2.2" fill="#FFFBEB" />
  </svg>
);

/** Custom Glowing Raindrop Nectar Icon (Kural #11) */
export const RainNectarIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M12 3 C12 3, 5.5 10.5, 5.5 14.8 A6.5 6.5 0 0 0 18.5 14.8 C18.5 10.5, 12 3, 12 3 Z" fill="#38BDF8" stroke="#0369A1" strokeWidth="1.6" />
    <path d="M9.5 15.2 A2.8 2.8 0 0 0 12.8 18" stroke="#FFFBEB" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/** Custom Sprouting Wisdom Seed Icon (Kural #24) */
export const ElephantWisdomIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M12 20 V11" stroke="#047857" strokeWidth="2" strokeLinecap="round" />
    <path d="M12 12 C7 12, 4.5 8.5, 5 5 C8.5 4.5, 12 7, 12 12 Z" fill="#34D399" stroke="#047857" strokeWidth="1.4" />
    <path d="M12 14 C17 14, 19.5 10.5, 19 7 C15.5 6.5, 12 9, 12 14 Z" fill="#FFD166" stroke="#B45309" strokeWidth="1.4" />
    <circle cx="12" cy="19.5" r="2.2" fill="#F59E0B" />
  </svg>
);

/** Custom Lotus Compassion Crown Icon (Kural #30) */
export const KindnessCrownIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4 17 L6.5 8.5 L12 12.5 L17.5 8.5 L20 17 Z" fill="#FFD166" stroke="#B45309" strokeWidth="1.6" strokeLinejoin="round" />
    <circle cx="12" cy="7" r="2" fill="#EF476F" />
    <path d="M5 19.5 H19" stroke="#B45309" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/** Custom Golden Lotus Medallion */
export const LotusMedallion: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#FFF8E7" stroke="#F59E0B" strokeWidth="2" />
    <path d="M20 9 C24 14, 24 22, 20 27 C16 22, 16 14, 20 9 Z" fill="#EF476F" />
    <path d="M20 27 C14 25, 10 20, 11 14 C16 16, 19 21, 20 27 Z" fill="#F472B6" />
    <path d="M20 27 C26 25, 30 20, 29 14 C24 16, 21 21, 20 27 Z" fill="#F472B6" />
    <path d="M12 28 C16 30, 24 30, 28 28" stroke="#06D6A0" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

/** Custom Sunburst Spark Emblem */
export const SunburstMedallion: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="2" />
    <path d="M20 7 L23 16 L32 16 L24.8 21.5 L27.5 30.5 L20 25 L12.5 30.5 L15.2 21.5 L8 16 L17 16 Z" fill="#FFB703" stroke="#B45309" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);

/** Custom Wisdom Lamp Emblem */
export const WisdomLampMedallion: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#EFF8FB" stroke="#118AB2" strokeWidth="2" />
    <path d="M20 9 C23 13, 23 17, 20 19 C17 17, 17 13, 20 9 Z" fill="#FFB703" />
    <path d="M11 22 H29 C27.5 27.5, 24 30, 20 30 C16 30, 12.5 27.5, 11 22 Z" fill="#118AB2" />
    <path d="M15 32 H25" stroke="#0E7490" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
