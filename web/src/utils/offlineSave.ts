export interface SavedKuralEntry {
  n: number;
  ch: number;
  title: string;
  l1: string;
  l2: string;
  ct: string;
  story: string;
  meaning: string;
  lang: string;
  infographic: string | null;
  audioUrl: string | null;
  savedAt: number;
}

const STORAGE_KEY = 'kural_saved_offline_v1';
const CACHE_NAME = 'kural-kids-offline-v1';

function chapterJsonPath(ch: number): string {
  return `/data/chapters/ch_${String(ch).padStart(3, '0')}.json`;
}

function persistSavedKurals(entries: SavedKuralEntry[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSavedKurals(): SavedKuralEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedKuralEntry =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as SavedKuralEntry).n === 'number' &&
        typeof (item as SavedKuralEntry).ch === 'number'
    );
  } catch {
    return [];
  }
}

export function isKuralSaved(n: number): boolean {
  return loadSavedKurals().some((entry) => entry.n === n);
}

export async function saveKuralOffline(entry: SavedKuralEntry): Promise<SavedKuralEntry[]> {
  const existing = loadSavedKurals().filter((item) => item.n !== entry.n);
  const next: SavedKuralEntry[] = [entry, ...existing];
  persistSavedKurals(next);

  if (typeof window !== 'undefined' && 'caches' in window && window.caches) {
    try {
      const cache = await window.caches.open(CACHE_NAME);
      const urls = [
        entry.infographic,
        entry.audioUrl,
        chapterJsonPath(entry.ch),
      ].filter((u): u is string => typeof u === 'string' && u.length > 0);

      await Promise.allSettled(
        urls.map(async (url) => {
          try {
            await cache.add(url);
          } catch {
            // Best-effort offline caching; skip unavailable assets
          }
        })
      );
    } catch {
      // CacheStorage unavailable or blocked
    }
  }

  return next;
}

export async function removeSavedKural(n: number): Promise<SavedKuralEntry[]> {
  const current = loadSavedKurals();
  const removed = current.find((item) => item.n === n);
  const next = current.filter((item) => item.n !== n);
  persistSavedKurals(next);

  if (removed && typeof window !== 'undefined' && 'caches' in window && window.caches) {
    try {
      const cache = await window.caches.open(CACHE_NAME);
      const urlsToDelete: string[] = [];

      if (removed.infographic && !next.some((e) => e.infographic === removed.infographic)) {
        urlsToDelete.push(removed.infographic);
      }
      if (removed.audioUrl && !next.some((e) => e.audioUrl === removed.audioUrl)) {
        urlsToDelete.push(removed.audioUrl);
      }
      if (!next.some((e) => e.ch === removed.ch)) {
        urlsToDelete.push(chapterJsonPath(removed.ch));
      }

      await Promise.allSettled(urlsToDelete.map((url) => cache.delete(url)));
    } catch {
      // Ignore cache cleanup errors
    }
  }

  return next;
}
