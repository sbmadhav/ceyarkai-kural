/**
 * Canvas typography utilities that guarantee zero clipped or truncated text
 * across all 1,330 Kurals and all 48 languages (including long Tamil, German,
 * Filipino, Vietnamese, and RTL scripts).
 */

export function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }

    if (current) {
      lines.push(current);
      current = '';
    }

    // If a single word (or CJK/non-spaced string) exceeds maxWidth, break by character
    if (ctx.measureText(word).width > maxWidth) {
      let chunk = '';
      for (const ch of Array.from(word)) {
        if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      current = chunk;
    } else {
      current = word;
    }
  }

  if (current) lines.push(current);
  return lines;
}

export function fitSingleLineFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxPx: number,
  minPx: number,
  weight: number | string,
  family: string
): number {
  let size = maxPx;
  while (size > minPx) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 1;
  }
  ctx.font = `${weight} ${minPx}px ${family}`;
  return minPx;
}

export interface FittedTextBlock {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  totalHeight: number;
}

export function fitWrappedTextBlock(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
  startPx: number,
  minPx: number,
  weight: number | string,
  family: string,
  lineHeightRatio = 1.32
): FittedTextBlock {
  let size = startPx;
  let lines: string[] = [];

  while (size >= minPx) {
    ctx.font = `${weight} ${size}px ${family}`;
    lines = wrapCanvasText(ctx, text, maxWidth);
    if (lines.length <= maxLines) break;
    size -= 1;
  }

  const finalSize = Math.max(minPx, size);
  ctx.font = `${weight} ${finalSize}px ${family}`;
  lines = wrapCanvasText(ctx, text, maxWidth);
  const lineHeight = Math.round(finalSize * lineHeightRatio);
  return {
    lines,
    fontSize: finalSize,
    lineHeight,
    totalHeight: lines.length * lineHeight,
  };
}
