import React from 'react';
import { BookOpen, Sparkles } from 'lucide-react';
import { getReelStrings } from '../utils/i18n';
import type { VoiceMode } from '../utils/voiceMode';

interface VoiceModeToggleProps {
  langCode: string;
  voiceMode: VoiceMode;
  onChange: (mode: VoiceMode) => void;
  variant?: 'surface' | 'hud';
  fullWidth?: boolean;
}

export const VoiceModeToggle: React.FC<VoiceModeToggleProps> = ({
  langCode,
  voiceMode,
  onChange,
  variant = 'surface',
  fullWidth = false,
}) => {
  if (langCode !== 'en-US') return null;

  const rt = getReelStrings(langCode);
  const isHud = variant === 'hud';

  const containerClass = isHud
    ? 'kv-reel-hud inline-flex items-center p-0.5 rounded-kv-bead gap-0.5'
    : 'inline-flex items-center p-1 rounded-kv-bead bg-olai border border-line-strong gap-1';

  const btnBase = fullWidth
    ? 'flex-1 min-h-[36px] px-2.5 py-1 rounded-kv-bead kv-text-caption font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors'
    : 'min-h-[32px] px-2.5 py-1 rounded-kv-bead kv-text-caption font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap';

  const activeClass = 'bg-manjal text-on-manjal';
  const inactiveClass = isHud
    ? 'text-on-karungal hover:text-manjal'
    : 'text-mai-soft hover:text-mai';

  return (
    <div
      role="group"
      aria-label={rt.voiceMode}
      className={`${containerClass} ${fullWidth ? 'w-full' : ''}`}
    >
      <button
        type="button"
        aria-pressed={voiceMode === 'storyteller'}
        onClick={() => onChange('storyteller')}
        className={`${btnBase} ${voiceMode === 'storyteller' ? activeClass : inactiveClass}`}
      >
        <BookOpen className="w-3.5 h-3.5 shrink-0" />
        <span>{rt.voiceStoryteller}</span>
      </button>
      <button
        type="button"
        aria-pressed={voiceMode === 'kid'}
        onClick={() => onChange('kid')}
        className={`${btnBase} ${voiceMode === 'kid' ? activeClass : inactiveClass}`}
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0" />
        <span>{rt.voiceKid}</span>
      </button>
    </div>
  );
};
