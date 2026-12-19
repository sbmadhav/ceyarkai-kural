import React from 'react';

/**
 * Olai Chuvadi (palm-leaf manuscript) brand mark.
 * Crisp stacked palm-leaf strips with traditional twin binding holes,
 * tying cord, and incised text lines. Uses currentColor / Kalvettu tokens.
 */
export const BookMarkIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 36 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Back palm-leaf strip */}
    <rect
      x="4"
      y="4"
      width="30"
      height="11"
      rx="3.5"
      fill="var(--olai-deep)"
      stroke="var(--manjal)"
      strokeWidth="1.6"
    />
    {/* Front palm-leaf strip */}
    <rect
      x="2"
      y="11"
      width="30"
      height="12"
      rx="3.5"
      fill="var(--olai)"
      stroke="var(--manjal)"
      strokeWidth="1.8"
    />
    {/* Twin traditional binding cord holes */}
    <circle cx="8" cy="17" r="1.8" fill="var(--karungal)" stroke="var(--venkalam)" strokeWidth="0.9" />
    <circle cx="26" cy="17" r="1.8" fill="var(--karungal)" stroke="var(--venkalam)" strokeWidth="0.9" />
    {/* Binding cord loop */}
    <path d="M8 15.2 V7.5 M26 15.2 V7.5" stroke="var(--manjal)" strokeWidth="1.4" strokeLinecap="round" />
    {/* Incised two-line kural strokes */}
    <path d="M12.5 15.2 H21.5 M13.5 18.8 H20.5" stroke="var(--mai)" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);
