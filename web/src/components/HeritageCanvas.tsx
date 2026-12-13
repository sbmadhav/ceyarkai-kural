import React from 'react';

/**
 * Calm, completely static Sangam Tamil heritage backdrop.
 * Warm palm-leaf parchment tone with a subtle non-moving Tamil pulli-kolam
 * dot-and-loop geometric motif and temple-arch corner filigree.
 * Zero ambient motion, zero parallax, zero vertigo.
 */
export const HeritageCanvas: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 12% 10%, rgba(243, 201, 105, 0.22) 0%, transparent 42%), radial-gradient(circle at 88% 12%, rgba(14, 107, 120, 0.10) 0%, transparent 38%), radial-gradient(circle at 50% 95%, rgba(184, 66, 43, 0.08) 0%, transparent 45%), linear-gradient(180deg, #FBF4E4 0%, #F6EAD0 100%)',
      }}
    >
      {/* Subtle static Tamil pulli-kolam geometric tile */}
      <svg className="w-full h-full opacity-[0.055]" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="sangam-kolam" width="96" height="96" patternUnits="userSpaceOnUse">
            {/* Pulli (dots) */}
            <circle cx="48" cy="48" r="2.2" fill="#8C5A1B" />
            <circle cx="48" cy="20" r="1.6" fill="#8C5A1B" />
            <circle cx="48" cy="76" r="1.6" fill="#8C5A1B" />
            <circle cx="20" cy="48" r="1.6" fill="#8C5A1B" />
            <circle cx="76" cy="48" r="1.6" fill="#8C5A1B" />
            {/* Kolam diamond & lotus loop */}
            <path
              d="M48 12 C62 28 68 34 84 48 C68 62 62 68 48 84 C34 68 28 62 12 48 C28 34 34 28 48 12 Z"
              fill="none"
              stroke="#8C5A1B"
              strokeWidth="1.2"
            />
            <circle cx="48" cy="48" r="16" fill="none" stroke="#0E6B78" strokeWidth="0.9" strokeDasharray="3 4" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#sangam-kolam)" />
      </svg>

      {/* Faint static top temple-brass horizon line */}
      <div
        className="absolute inset-x-0 top-0 h-1.5"
        style={{
          background: 'linear-gradient(90deg, #B8422B 0%, #D99B26 35%, #0E6B78 70%, #B8422B 100%)',
          opacity: 0.75,
        }}
      />
    </div>
  );
};
