import React from 'react';

/**
 * Calm, completely fixed Kalvettu heritage backdrop.
 * Stays pinned to the viewport (`position: fixed`) while the solid foreground
 * cards scroll smoothly over it (true fixed-background parallax, zero ambient drift).
 */
export const KalvettuGround: React.FC = () => {
  return (
    <div className="kv-fixed-ground" aria-hidden="true">
      <div className="kv-fixed-ground__kolam" />
    </div>
  );
};
