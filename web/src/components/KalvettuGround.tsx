import React from 'react';

interface KalvettuGroundProps {
  chapterNumber: number;
  bookNumber: number;
}

/**
 * Kalvettu page ground (Section 5):
 * - Leaf grain (provided by .kv-ground on body)
 * - Kolam tile (.kv-kolam)
 * - Floating jasmine blossoms in the outer side margins (.kv-float)
 * - Thin venkalam line-art Thiruvalluvar face sketches (.kv-sketch, face only, pathLength="1")
 * - Subtle chapter-themed particles (rain drops in patina for Chapter 2)
 * - Scroll-driven CSS parallax (.kv-parallax, .kv-depth-1/2/3), stops under prefers-reduced-motion
 */
export const KalvettuGround: React.FC<KalvettuGroundProps> = ({ chapterNumber, bookNumber }) => {
  const isRainChapter = chapterNumber === 2;

  return (
    <div className="kv-ground__layer kv-parallax" aria-hidden="true">
      <div className="kv-kolam" />

      {/* Floating jasmine blossoms kept in outer side margins */}
      <svg
        className="kv-float kv-depth-1"
        viewBox="0 0 24 24"
        width="36"
        height="36"
        style={{ insetInlineStart: '2%', insetBlockStart: '180px' }}
      >
        <g className="kv-jasmine">
          <ellipse cx="12" cy="6.5" rx="3" ry="5" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(72 12 12)" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(144 12 12)" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(216 12 12)" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(288 12 12)" />
        </g>
        <circle className="kv-jasmine__heart" cx="12" cy="12" r="2" />
      </svg>

      <svg
        className="kv-float kv-float--slow kv-depth-2"
        viewBox="0 0 24 24"
        width="30"
        height="30"
        style={{ insetInlineEnd: '2.5%', insetBlockStart: '340px' }}
      >
        <g className="kv-jasmine">
          <ellipse cx="12" cy="6.5" rx="3" ry="5" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(72 12 12)" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(144 12 12)" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(216 12 12)" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(288 12 12)" />
        </g>
        <circle className="kv-jasmine__heart" cx="12" cy="12" r="2" />
      </svg>

      <svg
        className="kv-float kv-float--fast kv-depth-3"
        viewBox="0 0 24 24"
        width="26"
        height="26"
        style={{ insetInlineStart: '3%', insetBlockStart: '680px' }}
      >
        <g className="kv-jasmine">
          <ellipse cx="12" cy="6.5" rx="3" ry="5" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(72 12 12)" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(144 12 12)" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(216 12 12)" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(288 12 12)" />
        </g>
        <circle className="kv-jasmine__heart" cx="12" cy="12" r="2" />
      </svg>

      <svg
        className="kv-float kv-float--slow kv-depth-1"
        viewBox="0 0 24 24"
        width="32"
        height="32"
        style={{ insetInlineEnd: '2%', insetBlockStart: '860px' }}
      >
        <g className="kv-jasmine">
          <ellipse cx="12" cy="6.5" rx="3" ry="5" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(72 12 12)" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(144 12 12)" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(216 12 12)" />
          <ellipse cx="12" cy="6.5" rx="3" ry="5" transform="rotate(288 12 12)" />
        </g>
        <circle className="kv-jasmine__heart" cx="12" cy="12" r="2" />
      </svg>

      {/* Thiruvalluvar face sketches (thin venkalam lines only: topknot, brow, gentle beard) */}
      <svg
        className="kv-sketch kv-depth-2"
        viewBox="0 0 64 72"
        width="64"
        height="72"
        style={{ insetInlineEnd: '1.5%', insetBlockStart: '120px' }}
      >
        {/* Topknot */}
        <path d="M26 16 C26 9 38 9 38 16" pathLength={1} />
        {/* Head & brow */}
        <path d="M20 26 C20 17 44 17 44 26 C44 35 41 42 32 45 C23 42 20 35 20 26" pathLength={1} />
        {/* Calm eyes */}
        <path d="M25 29 Q28 27 30 29 M34 29 Q36 27 39 29" pathLength={1} />
        {/* Flowing beard outline */}
        <path d="M22 39 C22 52 27 60 32 63 C37 60 42 52 42 39" pathLength={1} />
      </svg>

      <svg
        className="kv-sketch kv-depth-1"
        viewBox="0 0 64 72"
        width="52"
        height="58"
        style={{ insetInlineStart: '1.2%', insetBlockStart: '440px' }}
      >
        <path d="M26 16 C26 9 38 9 38 16" pathLength={1} style={{ animationDelay: '-3s' }} />
        <path d="M20 26 C20 17 44 17 44 26 C44 35 41 42 32 45 C23 42 20 35 20 26" pathLength={1} style={{ animationDelay: '-3s' }} />
        <path d="M25 29 Q28 27 30 29 M34 29 Q36 27 39 29" pathLength={1} style={{ animationDelay: '-3s' }} />
        <path d="M22 39 C22 52 27 60 32 63 C37 60 42 52 42 39" pathLength={1} style={{ animationDelay: '-3s' }} />
      </svg>

      <svg
        className="kv-sketch kv-depth-3"
        viewBox="0 0 64 72"
        width="56"
        height="64"
        style={{ insetInlineEnd: '2%', insetBlockStart: '620px' }}
      >
        <path d="M26 16 C26 9 38 9 38 16" pathLength={1} style={{ animationDelay: '-6s' }} />
        <path d="M20 26 C20 17 44 17 44 26 C44 35 41 42 32 45 C23 42 20 35 20 26" pathLength={1} style={{ animationDelay: '-6s' }} />
        <path d="M22 39 C22 52 27 60 32 63 C37 60 42 52 42 39" pathLength={1} style={{ animationDelay: '-6s' }} />
      </svg>

      {/* Chapter-themed subtle particles in outer margins */}
      {isRainChapter && (
        <>
          <svg className="kv-drip" viewBox="0 0 12 20" width="12" height="20" style={{ insetInlineStart: '4%', insetBlockStart: '240px' }}>
            <path d="M6 1 C6 1 11 9 11 13 A5 5 0 0 1 1 13 C1 9 6 1 6 1 Z" />
          </svg>
          <svg className="kv-drip" viewBox="0 0 12 20" width="10" height="17" style={{ insetInlineEnd: '4%', insetBlockStart: '460px', animationDelay: '-2.2s' }}>
            <path d="M6 1 C6 1 11 9 11 13 A5 5 0 0 1 1 13 C1 9 6 1 6 1 Z" />
          </svg>
          <svg className="kv-drip" viewBox="0 0 12 20" width="11" height="18" style={{ insetInlineStart: '2.5%', insetBlockStart: '760px', animationDelay: '-3.6s' }}>
            <path d="M6 1 C6 1 11 9 11 13 A5 5 0 0 1 1 13 C1 9 6 1 6 1 Z" />
          </svg>
        </>
      )}

      {!isRainChapter && bookNumber === 2 && (
        <svg className="kv-float kv-float--slow kv-depth-3" viewBox="0 0 24 24" width="22" height="22" style={{ insetInlineEnd: '3.5%', insetBlockStart: '500px' }}>
          <circle cx="12" cy="12" r="9" fill="none" stroke="var(--venkalam)" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="4" fill="none" stroke="var(--venkalam)" strokeWidth="1.2" />
        </svg>
      )}
    </div>
  );
};
