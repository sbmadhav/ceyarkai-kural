export type AgeMode = 'listen' | 'read' | 'make';

export interface LocaleMeta {
  code: string;
  en: string;
  nat: string;
  rtl: boolean;
  region: string;
}

export interface ChapterSummary {
  ch: number;
  ta: string;
  en: string;
  book: number;
  bookEn: string;
  bookTa: string;
  kStart: number;
  kEnd: number;
  localesReady: number;
  audioCount: number;
  hasInfographic: boolean;
}

export interface PwaManifest {
  appTitle: string;
  totalKurals: number;
  totalChapters: number;
  flagshipKurals: number[];
  audioKurals: Record<string, string[]>;
  locales: LocaleMeta[];
  chapters: ChapterSummary[];
}

export interface KuralLocaleScript {
  t?: string;
  ct?: string;
  h: string;
  s: string;
  m: string;
  c: string;
  p: string;
  caps: [string, string][];
}

export interface KuralAudioTrack {
  url: string;
  dur?: number;
  kuralStart?: number;
  kuralEnd?: number;
}

export interface KuralItem {
  n: number;
  t: string;
  dur: number;
  moral: string;
  l1: string;
  l2: string;
  syl: string;
  pal: string[];
  infographic: string | null;
  infographicVideo?: string | null;
  audio: Record<string, KuralAudioTrack>;
  locales: Record<string, KuralLocaleScript>;
}

export interface ChapterData {
  chapter_number: number;
  chapter_tamil: string;
  chapter_english: string;
  book_number: number;
  book_english: string;
  book_tamil: string;
  kurals: KuralItem[];
}
