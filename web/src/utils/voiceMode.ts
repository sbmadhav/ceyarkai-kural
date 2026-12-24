export type VoiceMode = 'storyteller' | 'kid';

const STORAGE_KEY = 'kural_voice_mode';

export function loadVoiceMode(): VoiceMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'kid' || raw === 'storyteller') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'storyteller';
}

export function saveVoiceMode(mode: VoiceMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export function resolveAudioUrl(
  defaultUrl: string | null | undefined,
  kuralNumber: number,
  langCode: string,
  voiceMode: VoiceMode
): string | null {
  if (langCode === 'en-US' && voiceMode === 'kid') {
    const padded = String(kuralNumber).padStart(4, '0');
    return `/r2/audio/kural_${padded}_en-US_kid.mp3`;
  }
  return defaultUrl ?? null;
}
