import React from 'react';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { getReelStrings, getUiStrings } from '../utils/i18n';

interface InstallAppSheetProps {
  open: boolean;
  onClose: () => void;
  langCode: string;
  isIos: boolean;
}

export const InstallAppSheet: React.FC<InstallAppSheetProps> = ({
  open,
  onClose,
  langCode,
  isIos,
}) => {
  const t = getUiStrings(langCode);
  const rt = getReelStrings(langCode);

  if (!open) return null;

  return (
    <div
      className="kv-sheet-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={rt.installTitle}
    >
      <div
        className="kv-card w-full max-w-md flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-kv-tile bg-manjal text-on-manjal border border-mai grid place-items-center shrink-0">
              <Download className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="kv-text-title text-mai break-words">{rt.installTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="kv-btn min-w-[44px] px-3 shrink-0"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isIos ? (
          <div className="space-y-3">
            <div className="p-3.5 rounded-kv-tile bg-olai-deep border border-line flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-sangu border border-line-strong text-manjal grid place-items-center shrink-0">
                <Share className="w-4 h-4" aria-hidden="true" />
              </span>
              <p className="kv-text-body text-mai">{rt.installStep1Ios}</p>
            </div>
            <div className="p-3.5 rounded-kv-tile bg-olai-deep border border-line flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-sangu border border-line-strong text-manjal grid place-items-center shrink-0">
                <PlusSquare className="w-4 h-4" aria-hidden="true" />
              </span>
              <p className="kv-text-body text-mai">{rt.installStep2Ios}</p>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-kv-tile bg-olai-deep border border-line flex items-start gap-3">
            <span className="w-9 h-9 rounded-full bg-sangu border border-line-strong text-manjal grid place-items-center shrink-0">
              <Download className="w-4 h-4" aria-hidden="true" />
            </span>
            <p className="kv-text-body text-mai">{rt.installStepGeneric}</p>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="kv-btn kv-btn--primary w-full"
        >
          {t.close}
        </button>
      </div>
    </div>
  );
};
