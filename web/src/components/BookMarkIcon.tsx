import React from 'react';

/**
 * Kalvettu three-stroke book mark icon (Section 5 / 6.2).
 * Uses currentColor (or var(--manjal) inside .kv-bar__brand). Never flips in RTL.
 */
export const BookMarkIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M5 6h14" />
    <path d="M5 12h14" />
    <path d="M5 18h10" />
  </svg>
);
