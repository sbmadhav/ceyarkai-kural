import React from 'react';

interface KalvettuGroundProps {
  chapterNumber: number;
  bookNumber: number;
}

/**
 * Kalvettu heritage ground (Section 5 of the Kalvettu Design Guide):
 * - Fixed palm-leaf grain + kolam backdrop (never jitters)
 * - Outer-margin animated motifs in scroll-driven 3-depth CSS parallax (.kv-parallax, .kv-depth-1/2/3):
 *   1. Floating 5-petal jasmine blossoms (.kv-float, .kv-jasmine)
 *   2. Thiruvalluvar face line-sketches (exact Kalvettu 13-path SVG, .kv-sketch, kv-draw)
 *   3. Valluvar Kottam stone chariot monument line-sketch (.kv-sketch, kv-draw)
 *   4. Olai Chuvadi palm-leaf manuscript & stylus line-sketch (.kv-sketch, kv-draw)
 *   5. Chapter-themed particles (patina raindrops for Ch 2, bronze coins for Book 2, petals for Book 3)
 * - Foreground cards remain 100% solid opaque above this layer; all motion stops under prefers-reduced-motion.
 */
const JasmineBlossom: React.FC<{
  className: string;
  size: number;
  style: React.CSSProperties;
}> = ({ className, size, style }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    width={size}
    height={size}
    style={style}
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
);

const ThiruvalluvarSketch: React.FC<{
  className: string;
  size: number;
  style: React.CSSProperties;
  delay?: string;
}> = ({ className, size, style, delay }) => {
  const pathStyle = delay ? { animationDelay: delay } : undefined;
  return (
    <svg
      className={className}
      viewBox="0 0 48 56"
      width={size}
      height={Math.round((size * 56) / 48)}
      style={style}
    >
      <circle pathLength={1} cx="24" cy="8" r="5" style={pathStyle} />
      <path pathLength={1} d="M13 26C13 17 18 13 24 13C30 13 35 17 35 26" style={pathStyle} />
      <path pathLength={1} d="M13 26C13 34 16 38 16 40C17 48 21 54 24 54C27 54 31 48 32 40C32 38 35 34 35 26" style={pathStyle} />
      <path pathLength={1} d="M13 25C10 25 10 31 13 32" style={pathStyle} />
      <path pathLength={1} d="M35 25C38 25 38 31 35 32" style={pathStyle} />
      <path pathLength={1} d="M19 18.5h10M20 21h8" style={pathStyle} />
      <path pathLength={1} d="M17 25Q19.5 23 22 25" style={pathStyle} />
      <path pathLength={1} d="M26 25Q28.5 23 31 25" style={pathStyle} />
      <path pathLength={1} d="M17.5 28Q19.5 26.5 21.5 28" style={pathStyle} />
      <path pathLength={1} d="M26.5 28Q28.5 26.5 30.5 28" style={pathStyle} />
      <path pathLength={1} d="M24 27V33L22.5 34.5" style={pathStyle} />
      <path pathLength={1} d="M17 38Q21 35 24 37.5Q27 35 31 38" style={pathStyle} />
      <path pathLength={1} d="M21 43Q22 48 24 50M27 43Q26 48 24 50" style={pathStyle} />
    </svg>
  );
};

const ValluvarKottamSketch: React.FC<{
  className: string;
  size: number;
  style: React.CSSProperties;
  delay?: string;
}> = ({ className, size, style, delay }) => {
  const pathStyle = delay ? { animationDelay: delay } : undefined;
  return (
    <svg
      className={className}
      viewBox="0 0 64 72"
      width={size}
      height={Math.round((size * 72) / 64)}
      style={style}
    >
      {/* Kalasam finial & dome */}
      <path pathLength={1} d="M32 6V11M29 11H35" style={pathStyle} />
      <path pathLength={1} d="M25 18C25 13 39 13 39 18Z" style={pathStyle} />
      {/* Tiered temple-chariot vimana */}
      <path pathLength={1} d="M21 25H43L40 18H24Z" style={pathStyle} />
      <path pathLength={1} d="M17 33H47L44 25H20Z" style={pathStyle} />
      {/* Sanctum pillars */}
      <path pathLength={1} d="M16 33V48M24 33V48M40 33V48M48 33V48" style={pathStyle} />
      <path pathLength={1} d="M28 48V40C28 37.5 36 37.5 36 40V48" style={pathStyle} />
      {/* Stepped stone plinth */}
      <path pathLength={1} d="M11 48H53V54H11Z" style={pathStyle} />
      <path pathLength={1} d="M7 54H57V59H7Z" style={pathStyle} />
      {/* Carved stone chariot wheels */}
      <circle pathLength={1} cx="19" cy="61" r="6.5" style={pathStyle} />
      <circle pathLength={1} cx="19" cy="61" r="2" style={pathStyle} />
      <circle pathLength={1} cx="45" cy="61" r="6.5" style={pathStyle} />
      <circle pathLength={1} cx="45" cy="61" r="2" style={pathStyle} />
      <path pathLength={1} d="M19 54.5V67.5M12.5 61H25.5M45 54.5V67.5M38.5 61H51.5" style={pathStyle} />
    </svg>
  );
};

const OlaiChuvadiSketch: React.FC<{
  className: string;
  size: number;
  style: React.CSSProperties;
  delay?: string;
}> = ({ className, size, style, delay }) => {
  const pathStyle = delay ? { animationDelay: delay } : undefined;
  return (
    <svg
      className={className}
      viewBox="0 0 72 48"
      width={size}
      height={Math.round((size * 48) / 72)}
      style={style}
    >
      {/* Top palm leaf */}
      <path pathLength={1} d="M6 16C12 11 60 11 66 16C60 22 12 22 6 16Z" style={pathStyle} />
      {/* Stacked lower palm leaves */}
      <path pathLength={1} d="M8 23C16 28 56 28 64 23" style={pathStyle} />
      <path pathLength={1} d="M10 30C18 35 54 35 62 30" style={pathStyle} />
      {/* Cord holes */}
      <circle pathLength={1} cx="18" cy="16.5" r="2" style={pathStyle} />
      <circle pathLength={1} cx="54" cy="16.5" r="2" style={pathStyle} />
      {/* Binding cord loop */}
      <path pathLength={1} d="M18 14.5C18 8 24 8 24 12M54 14.5C54 8 48 8 48 12" style={pathStyle} />
      {/* Incised script lines */}
      <path pathLength={1} d="M25 15.5H47M27 18.5H45" style={pathStyle} />
      {/* Ezhuthani writing stylus resting diagonally */}
      <path pathLength={1} d="M48 41L65 28M65 28C67 26.5 68 28.5 66 30L49 42L45 43Z" style={pathStyle} />
    </svg>
  );
};

export const KalvettuGround: React.FC<KalvettuGroundProps> = ({
  chapterNumber,
  bookNumber,
}) => {
  const isRainChapter = chapterNumber === 2;

  return (
    <>
      {/* Fixed stationary palm-leaf grain + kolam backdrop */}
      <div className="kv-fixed-ground" aria-hidden="true">
        <div className="kv-fixed-ground__kolam" />
      </div>

      {/* Scroll-driven 3-depth parallax outer-margin heritage motifs */}
      <div className="kv-ground__layer kv-parallax kv-ground-motifs" aria-hidden="true">
        {/* Floating jasmine blossoms (outer margins only) */}
        <JasmineBlossom
          className="kv-float kv-depth-1"
          size={36}
          style={{ insetInlineStart: '1.8%', insetBlockStart: '150px' }}
        />
        <JasmineBlossom
          className="kv-float kv-float--slow kv-depth-2"
          size={28}
          style={{ insetInlineEnd: '2.2%', insetBlockStart: '330px' }}
        />
        <JasmineBlossom
          className="kv-float kv-float--fast kv-depth-3"
          size={30}
          style={{ insetInlineStart: '2.4%', insetBlockStart: '720px' }}
        />
        <JasmineBlossom
          className="kv-float kv-float--slow kv-depth-1"
          size={34}
          style={{ insetInlineEnd: '1.8%', insetBlockStart: '960px' }}
        />
        <JasmineBlossom
          className="kv-float kv-depth-2"
          size={26}
          style={{ insetInlineStart: '2%', insetBlockStart: '1260px' }}
        />

        {/* Thiruvalluvar face line-sketches (exact Kalvettu 13-path drawing) */}
        <ThiruvalluvarSketch
          className="kv-sketch kv-depth-2"
          size={58}
          style={{ insetInlineEnd: '1.4%', insetBlockStart: '130px' }}
        />
        <ThiruvalluvarSketch
          className="kv-sketch kv-depth-1"
          size={52}
          style={{ insetInlineStart: '1.2%', insetBlockStart: '1010px' }}
          delay="-4.5s"
        />

        {/* Valluvar Kottam stone chariot line-sketch */}
        <ValluvarKottamSketch
          className="kv-sketch kv-depth-1"
          size={64}
          style={{ insetInlineStart: '1%', insetBlockStart: '430px' }}
          delay="-2.2s"
        />

        {/* Olai Chuvadi palm-leaf manuscript & stylus line-sketch */}
        <OlaiChuvadiSketch
          className="kv-sketch kv-depth-3"
          size={68}
          style={{ insetInlineEnd: '1.2%', insetBlockStart: '620px' }}
          delay="-5.8s"
        />

        {/* Chapter-themed subtle particles in outer margins */}
        {isRainChapter && (
          <>
            <svg
              className="kv-drip kv-depth-2"
              viewBox="0 0 24 24"
              width="20"
              height="20"
              style={{ insetInlineEnd: '3.2%', insetBlockStart: '490px' }}
            >
              <path d="M12 3c3 4.5 5 7.5 5 10.5a5 5 0 0 1-10 0C7 10.5 9 7.5 12 3Z" />
            </svg>
            <svg
              className="kv-drip kv-depth-3"
              viewBox="0 0 24 24"
              width="16"
              height="16"
              style={{ insetInlineStart: '3.2%', insetBlockStart: '590px', animationDelay: '-2.3s' }}
            >
              <path d="M12 3c3 4.5 5 7.5 5 10.5a5 5 0 0 1-10 0C7 10.5 9 7.5 12 3Z" />
            </svg>
            <svg
              className="kv-drip kv-depth-1"
              viewBox="0 0 24 24"
              width="18"
              height="18"
              style={{ insetInlineEnd: '2.8%', insetBlockStart: '830px', animationDelay: '-3.7s' }}
            >
              <path d="M12 3c3 4.5 5 7.5 5 10.5a5 5 0 0 1-10 0C7 10.5 9 7.5 12 3Z" />
            </svg>
          </>
        )}

        {!isRainChapter && bookNumber === 2 && (
          <svg
            className="kv-float kv-float--slow kv-depth-3"
            viewBox="0 0 24 24"
            width="24"
            height="24"
            style={{ insetInlineEnd: '3%', insetBlockStart: '500px' }}
          >
            <circle cx="12" cy="12" r="9" fill="none" stroke="var(--venkalam)" strokeWidth="1.5" />
            <circle cx="12" cy="12" r="4" fill="none" stroke="var(--venkalam)" strokeWidth="1.2" />
          </svg>
        )}

        {!isRainChapter && bookNumber === 3 && (
          <svg
            className="kv-float kv-float--fast kv-depth-2"
            viewBox="0 0 24 24"
            width="24"
            height="24"
            style={{ insetInlineEnd: '3%', insetBlockStart: '500px' }}
          >
            <path
              d="M12 4C9 8 7 11 7 14a5 5 0 0 0 10 0c0-3-2-6-5-10Z"
              fill="var(--sangu)"
              stroke="var(--kaavi)"
              strokeWidth="1.2"
            />
          </svg>
        )}
      </div>
    </>
  );
};
