import type { AgeMode } from '../types';

const SHORT_LANG_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  hi: 'hi-IN',
  ar: 'ar-XA',
  he: 'he-IL',
  ur: 'ur-IN',
  es: 'es-US',
  fr: 'fr-FR',
  de: 'de-DE',
  zh: 'cmn-CN',
  ja: 'ja-JP',
  ko: 'ko-KR',
  pt: 'pt-BR',
  ru: 'ru-RU',
  it: 'it-IT',
  nl: 'nl-NL',
  te: 'te-IN',
  ml: 'ml-IN',
  kn: 'kn-IN',
  mr: 'mr-IN',
  bn: 'bn-IN',
  gu: 'gu-IN',
  pa: 'pa-IN',
};

export function normalizeLangSegment(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (SHORT_LANG_MAP[lower]) return SHORT_LANG_MAP[lower];
  return trimmed;
}

export interface ParsedRoute {
  isHome: boolean;
  kural: number;
  chapter: number;
  lang: string;
  mode: AgeMode;
}

/**
 * Parses clean per-Kural URLs:
 *   / -> visual Home page (unless ?kural= is provided)
 *   /kural/:id
 *   /:lang/kural/:id
 *   /chapter/:ch
 * Also supports legacy query params (?kural=&lang=&mode=) cleanly.
 */
export function parseAppRoute(
  pathname: string,
  search: string,
  fallbackLang = 'en-US',
  fallbackKural = 1,
  fallbackMode: AgeMode = 'read'
): ParsedRoute {
  const params = new URLSearchParams(search);
  let kural = fallbackKural;
  let lang = normalizeLangSegment(params.get('lang')) || fallbackLang;
  const rawMode = params.get('mode') || fallbackMode;
  const mode: AgeMode = rawMode === 'listen' || rawMode === 'make' ? rawMode : 'read';

  const parts = pathname.split('/').filter(Boolean);
  let isHome = false;

  if (parts[0] === 'kural' && parts[1]) {
    const n = Number(parts[1]);
    if (Number.isInteger(n) && n >= 1 && n <= 1330) kural = n;
  } else if (parts.length >= 3 && parts[1] === 'kural') {
    const segLang = normalizeLangSegment(parts[0]);
    if (segLang) lang = segLang;
    const n = Number(parts[2]);
    if (Number.isInteger(n) && n >= 1 && n <= 1330) kural = n;
  } else if (parts[0] === 'chapter' && parts[1]) {
    const ch = Number(parts[1]);
    if (Number.isInteger(ch) && ch >= 1 && ch <= 133) kural = (ch - 1) * 10 + 1;
  } else {
    const qk = Number(params.get('kural'));
    if (Number.isInteger(qk) && qk >= 1 && qk <= 1330) {
      kural = qk;
    } else if (parts.length === 0) {
      isHome = true;
    }
  }

  return {
    isHome,
    kural,
    chapter: Math.floor((kural - 1) / 10) + 1,
    lang,
    mode,
  };
}

export function buildKuralPath(kuralNum: number, langCode: string, mode?: AgeMode): string {
  const base = langCode === 'en-US' ? `/kural/${kuralNum}` : `/${encodeURIComponent(langCode)}/kural/${kuralNum}`;
  if (mode && mode !== 'read') {
    return `${base}?mode=${mode}`;
  }
  return base;
}
