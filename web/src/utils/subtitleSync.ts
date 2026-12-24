export type SpokenPart = 'h' | 's' | 'kural' | 'ct' | 'm' | 'c';

export interface TimedToken {
  text: string;
  isWord: boolean;
  start: number;
  end: number;
  index: number;
  part: SpokenPart;
}

export interface AudioSegments {
  storyStart: number;
  storyEnd: number;
  kuralStart: number;
  kuralEnd: number;
  meaningStart: number;
  meaningEnd: number;
}

export interface SpokenTimeline {
  segments: AudioSegments;
  seg1Tokens: TimedToken[];
  seg2Tokens: TimedToken[];
  seg3Tokens: TimedToken[];
}

export interface SubtitleWindow {
  tokens: TimedToken[];
  hasLeadingEllipsis: boolean;
  hasTrailingEllipsis: boolean;
}

const STRONG_PAUSE_RE = /[.!?।。؟]/;
const MEDIUM_PAUSE_RE = /[,;:،、]/;
const STITCH_SILENCE_SEC = 0.32;

export function computeAudioSegments(
  audioTrack: { url?: string; dur?: number; kuralStart?: number; kuralEnd?: number } | null,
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
    const silence = STITCH_SILENCE_SEC * scale;
    const storyEnd = Math.max(0.2, kStart - silence);
    const meaningStart = Math.min(Math.max(kEnd, totalDur - 0.2), kEnd + silence);
    return {
      storyStart: 0,
      storyEnd,
      kuralStart: kStart,
      kuralEnd: kEnd,
      meaningStart,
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

export function buildMultiPartTimedTokens(
  parts: { part: SpokenPart; text: string }[],
  startSec: number,
  endSec: number,
  langCode: string
): TimedToken[] {
  const cleanParts = parts
    .map((p) => ({ part: p.part, text: (p.text || '').trim() }))
    .filter((p) => p.text.length > 0);

  if (cleanParts.length === 0) return [];

  const raw: { text: string; isWord: boolean; part: SpokenPart; partBoundaryAfter?: boolean }[] = [];
  cleanParts.forEach((p, partIdx) => {
    if (partIdx > 0) {
      raw.push({ text: ' ', isWord: false, part: p.part });
    }
    const toks = tokenizeText(p.text, langCode);
    toks.forEach((tok, idx) => {
      raw.push({
        text: tok.text,
        isWord: tok.isWord,
        part: p.part,
        partBoundaryAfter: partIdx < cleanParts.length - 1 && idx === toks.length - 1,
      });
    });
  });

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
      part: item.part,
    }));
  }

  const weights: number[] = [];
  let totalWeight = 0;
  for (let w = 0; w < wordIndices.length; w += 1) {
    const tokIdx = wordIndices[w];
    const nextWordTokIdx = w + 1 < wordIndices.length ? wordIndices[w + 1] : raw.length;
    const base = Math.min(14, Math.max(2, raw[tokIdx].text.length));
    let pauseBonus = 0;
    let crossesPartBoundary = Boolean(raw[tokIdx].partBoundaryAfter);
    for (let k = tokIdx + 1; k < nextWordTokIdx; k += 1) {
      if (raw[k].partBoundaryAfter) crossesPartBoundary = true;
      const sep = raw[k].text;
      if (STRONG_PAUSE_RE.test(sep)) {
        pauseBonus = Math.max(pauseBonus, 4);
      } else if (MEDIUM_PAUSE_RE.test(sep)) {
        pauseBonus = Math.max(pauseBonus, 2);
      }
    }
    if (crossesPartBoundary) {
      pauseBonus = Math.max(pauseBonus, 5);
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
    part: item.part,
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

export function buildTimedTokens(
  text: string,
  startSec: number,
  endSec: number,
  langCode: string,
  part: SpokenPart = 's'
): TimedToken[] {
  return buildMultiPartTimedTokens([{ part, text }], startSec, endSec, langCode);
}

/**
 * Builds the exact 3-segment spoken timeline matching our TTS synthesis scripts:
 * - Segment 1 (0 -> kuralStart - 0.32s): [h, s] (deduplicated if s already begins with h)
 * - Segment 2 (kuralStart -> kuralEnd): Tamil Kural couplet (l1 + l2)
 * - Segment 3 (kuralEnd + 0.32s -> dur):
 *     - Starter 60 (_v2/_v3/_v4 or _kid with ct): [ct, m]
 *     - Standard 1,270 (.mp3): [m, c]
 */
export function buildSpokenTimeline(
  kural: { l1: string; l2: string },
  script: { h?: string; s?: string; ct?: string; m?: string; c?: string },
  audioTrack: { url?: string; dur?: number; kuralStart?: number; kuralEnd?: number } | null,
  actualDur: number,
  langCode: string
): SpokenTimeline {
  const segments = computeAudioSegments(audioTrack, actualDur);

  // Segment 1: hook (h) + story (s)
  const hText = (script.h || '').trim();
  const sText = (script.s || '').trim();
  const seg1Parts: { part: SpokenPart; text: string }[] = [];
  if (hText && (!sText || !sText.startsWith(hText))) {
    seg1Parts.push({ part: 'h', text: hText });
  }
  if (sText) {
    seg1Parts.push({ part: 's', text: sText });
  }

  const seg1Tokens = buildMultiPartTimedTokens(
    seg1Parts,
    segments.storyStart,
    segments.storyEnd,
    langCode
  );

  // Segment 2: Tamil Kural couplet
  const kuralText = `${kural.l1 || ''} ${kural.l2 || ''}`.trim();
  const seg2Tokens =
    segments.kuralEnd > segments.kuralStart && kuralText
      ? buildMultiPartTimedTokens(
          [{ part: 'kural', text: kuralText }],
          segments.kuralStart,
          segments.kuralEnd,
          'ta-IN'
        )
      : [];

  // Segment 3: Starter 60 (_v2/_v3/_v4/_kid with ct) speaks [ct, m]; standard speaks [m, c]
  const ctText = (script.ct || '').trim();
  const mText = (script.m || '').trim();
  const cText = (script.c || '').trim();
  const url = audioTrack?.url || '';
  const isStarterUpgradedAudio = Boolean(ctText) && /(_v[234]|_kid)\.mp3$/i.test(url);

  const seg3Parts: { part: SpokenPart; text: string }[] = [];
  if (isStarterUpgradedAudio) {
    seg3Parts.push({ part: 'ct', text: ctText });
    if (mText && mText !== ctText) {
      seg3Parts.push({ part: 'm', text: mText });
    }
  } else {
    if (mText) {
      seg3Parts.push({ part: 'm', text: mText });
    }
    if (cText && cText !== mText) {
      seg3Parts.push({ part: 'c', text: cText });
    }
  }

  const seg3Tokens = buildMultiPartTimedTokens(
    seg3Parts,
    segments.meaningStart,
    segments.meaningEnd,
    langCode
  );

  return { segments, seg1Tokens, seg2Tokens, seg3Tokens };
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
