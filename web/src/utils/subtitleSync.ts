export interface TimedToken {
  text: string;
  isWord: boolean;
  start: number;
  end: number;
  index: number;
}

export interface AudioSegments {
  storyStart: number;
  storyEnd: number;
  kuralStart: number;
  kuralEnd: number;
  meaningStart: number;
  meaningEnd: number;
}

export interface SubtitleWindow {
  tokens: TimedToken[];
  hasLeadingEllipsis: boolean;
  hasTrailingEllipsis: boolean;
}

const STRONG_PAUSE_RE = /[.!?।。؟]/;
const MEDIUM_PAUSE_RE = /[,;:،、]/;

export function computeAudioSegments(
  audioTrack: { dur?: number; kuralStart?: number; kuralEnd?: number } | null,
  actualDur: number
): AudioSegments {
  const trackDur = audioTrack?.dur && audioTrack.dur > 0 ? audioTrack.dur : 0;
  const totalDur = Math.max(1, actualDur > 0 ? actualDur : trackDur || 32);

  if (
    audioTrack?.kuralStart &&
    audioTrack.kuralStart > 0 &&
    audioTrack?.kuralEnd &&
    audioTrack.kuralEnd > audioTrack.kuralStart
  ) {
    const scale = trackDur > 0 ? totalDur / trackDur : 1;
    const kStart = Math.min(totalDur * 0.9, audioTrack.kuralStart * scale);
    const kEnd = Math.min(totalDur, Math.max(kStart + 0.5, audioTrack.kuralEnd * scale));
    return {
      storyStart: 0,
      storyEnd: kStart,
      kuralStart: kStart,
      kuralEnd: kEnd,
      meaningStart: kEnd,
      meaningEnd: totalDur,
    };
  }

  const split = totalDur * 0.65;
  return {
    storyStart: 0,
    storyEnd: split,
    kuralStart: split,
    kuralEnd: split,
    meaningStart: split,
    meaningEnd: totalDur,
  };
}

function tokenizeText(text: string, langCode: string): { text: string; isWord: boolean }[] {
  if (!text) return [];
  const SegmenterCtor =
    typeof Intl !== 'undefined'
      ? (Intl as unknown as {
          Segmenter?: new (
            locales?: string | string[],
            options?: { granularity?: 'grapheme' | 'word' | 'sentence' }
          ) => { segment: (input: string) => Iterable<{ segment: string; isWordLike?: boolean }> };
        }).Segmenter
      : undefined;

  if (SegmenterCtor) {
    try {
      const seg = new SegmenterCtor(langCode, { granularity: 'word' });
      const out: { text: string; isWord: boolean }[] = [];
      for (const part of seg.segment(text)) {
        out.push({ text: part.segment, isWord: Boolean(part.isWordLike) });
      }
      if (out.length > 0) return out;
    } catch {
      // fall through to regex tokenizer
    }
  }

  const parts = text.split(/(\s+)/);
  const out: { text: string; isWord: boolean }[] = [];
  for (const part of parts) {
    if (!part) continue;
    const isWord = /[\p{L}\p{N}]/u.test(part);
    out.push({ text: part, isWord });
  }
  return out;
}

export function buildTimedTokens(
  text: string,
  startSec: number,
  endSec: number,
  langCode: string
): TimedToken[] {
  const raw = tokenizeText(text, langCode);
  if (raw.length === 0) return [];

  const span = Math.max(0.1, endSec - startSec);
  const wordIndices: number[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    if (raw[i].isWord) wordIndices.push(i);
  }

  if (wordIndices.length === 0) {
    return raw.map((item, idx) => ({
      text: item.text,
      isWord: false,
      start: startSec,
      end: endSec,
      index: idx,
    }));
  }

  const weights: number[] = [];
  let totalWeight = 0;
  for (let w = 0; w < wordIndices.length; w += 1) {
    const tokIdx = wordIndices[w];
    const nextWordTokIdx = w + 1 < wordIndices.length ? wordIndices[w + 1] : raw.length;
    const base = Math.min(14, Math.max(2, raw[tokIdx].text.length));
    let pauseBonus = 0;
    for (let k = tokIdx + 1; k < nextWordTokIdx; k += 1) {
      const sep = raw[k].text;
      if (STRONG_PAUSE_RE.test(sep)) {
        pauseBonus = Math.max(pauseBonus, 4);
      } else if (MEDIUM_PAUSE_RE.test(sep)) {
        pauseBonus = Math.max(pauseBonus, 2);
      }
    }
    const weight = base + pauseBonus;
    weights.push(weight);
    totalWeight += weight;
  }

  const result: TimedToken[] = raw.map((item, idx) => ({
    text: item.text,
    isWord: item.isWord,
    start: startSec,
    end: startSec,
    index: idx,
  }));

  let cumWeight = 0;
  for (let w = 0; w < wordIndices.length; w += 1) {
    const tokIdx = wordIndices[w];
    const wStart = startSec + (cumWeight / totalWeight) * span;
    cumWeight += weights[w];
    const wEnd = startSec + (cumWeight / totalWeight) * span;
    result[tokIdx].start = wStart;
    result[tokIdx].end = wEnd;

    const nextWordTokIdx = w + 1 < wordIndices.length ? wordIndices[w + 1] : raw.length;
    for (let k = tokIdx + 1; k < nextWordTokIdx; k += 1) {
      result[k].start = wEnd;
      result[k].end = wEnd;
    }
  }

  return result;
}

export function getActiveWordIndex(tokens: TimedToken[], currentTime: number): number {
  if (tokens.length === 0) return -1;
  let firstWordIdx = -1;
  let lastWordIdx = -1;

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (!tok.isWord) continue;
    if (firstWordIdx === -1) firstWordIdx = i;
    lastWordIdx = i;
    if (currentTime >= tok.start && currentTime < tok.end) {
      return i;
    }
  }

  if (firstWordIdx === -1 || lastWordIdx === -1) return -1;
  const segStart = tokens[firstWordIdx].start;
  const segEnd = tokens[lastWordIdx].end;
  if (currentTime >= segStart && currentTime <= segEnd) {
    return lastWordIdx;
  }
  return -1;
}

export function getSubtitleWindow(
  tokens: TimedToken[],
  activeWordIdx: number,
  windowSize = 9
): SubtitleWindow {
  if (tokens.length === 0) {
    return { tokens: [], hasLeadingEllipsis: false, hasTrailingEllipsis: false };
  }

  const wordTokenIndices: number[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i].isWord) wordTokenIndices.push(i);
  }

  if (wordTokenIndices.length === 0) {
    return { tokens, hasLeadingEllipsis: false, hasTrailingEllipsis: false };
  }

  const activeSlot = Math.max(0, wordTokenIndices.indexOf(activeWordIdx));
  const safeWindow = Math.max(3, windowSize);
  const pageStart = Math.floor(activeSlot / safeWindow) * safeWindow;
  const pageEnd = Math.min(wordTokenIndices.length - 1, pageStart + safeWindow - 1);

  const startTok = wordTokenIndices[pageStart];
  let endTok = wordTokenIndices[pageEnd];

  // Include attached trailing punctuation right after the last word (but skip trailing whitespace)
  while (endTok + 1 < tokens.length && !tokens[endTok + 1].isWord && tokens[endTok + 1].text.trim() !== '') {
    endTok += 1;
  }

  return {
    tokens: tokens.slice(startTok, endTok + 1),
    hasLeadingEllipsis: pageStart > 0,
    hasTrailingEllipsis: pageEnd < wordTokenIndices.length - 1,
  };
}
