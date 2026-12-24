import React, { useState } from 'react';
import { Check, Copy, Download, Moon, RotateCcw, Share2, Sparkles, Sun, X } from 'lucide-react';
import type { KuralItem, KuralLocaleScript } from '../types';
import { fitSingleLineFont, fitWrappedTextBlock } from '../utils/canvasText';
import { cleanDisplayTitle, formatNum, getCssToken, getReelStrings, getUiStrings } from '../utils/i18n';
import { buildKuralPath } from '../utils/routes';

interface GrownUpsSheetProps {
  open: boolean;
  onClose: () => void;
  kural: KuralItem;
  script: KuralLocaleScript;
  langCode: string;
  isRtl: boolean;
  bedtime: boolean;
  onToggleBedtime: () => void;
  canInstall: boolean;
  onInstall: () => void;
  onResetProgress: () => void;
  onOpenRemix?: () => void;
}

/**
 * Kalvettu Grown-ups Sheet (Section 6.2 & 7.2):
 * Reached via a 2-second press-and-hold on "Grown-ups" (or "Make a poster").
 * Houses poster export (token-only canvas, zero hex, zero clipping), share, copy link,
 * bedtime night theme, install app, and reset progress.
 */
export const GrownUpsSheet: React.FC<GrownUpsSheetProps> = ({
  open,
  onClose,
  kural,
  script,
  langCode,
  isRtl,
  bedtime,
  onToggleBedtime,
  canInstall,
  onInstall,
  onResetProgress,
  onOpenRemix,
}) => {
  const t = getUiStrings(langCode);
  const r = getReelStrings(langCode);
  const [copied, setCopied] = useState(false);
  const [posterSaved, setPosterSaved] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  if (!open) return null;

  const titleText = cleanDisplayTitle(script.t || kural.t);
  const publicOrigin =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
      ? window.location.origin
      : 'https://thirukkuralforkids.com';
  const shareUrl = `${publicOrigin}${buildKuralPath(kural.n, langCode)}`;
  const shareText = `${t.kural} ${formatNum(langCode, kural.n)}: ${titleText}\n\n${kural.l1}\n${kural.l2}\n\n${script.c}\n${shareUrl}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 3500);
    } catch {
      setCopied(false);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${t.kural} ${formatNum(langCode, kural.n)}: ${titleText}`,
          text: shareText,
          url: shareUrl,
        });
      } catch {
        // user dismissed share sheet
      }
    } else {
      handleCopy();
    }
  };

  const handleDownloadPoster = async () => {
    setExporting(true);
    try {
      const W = 1080;
      const H = 1920;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Read all colors from Kalvettu CSS tokens (zero hardcoded hex)
      const cOlai = getCssToken('--olai');
      const cSangu = getCssToken('--sangu');
      const cMai = getCssToken('--mai');
      const cKarungal = getCssToken('--karungal');
      const cOnKarungal = getCssToken('--on-karungal');
      const cManjal = getCssToken('--manjal');
      const cVenkalam = getCssToken('--venkalam');

      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, kural.pal[0] || cOlai);
      grad.addColorStop(1, kural.pal[1] || cKarungal);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (kural.infographic) {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = kural.infographic!;
          img.onload = () => {
            const scale = Math.max(W / img.width, H / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
            resolve();
          };
          img.onerror = () => resolve();
        });
      }

      const tamilFamily = getCssToken('--font-verse', 'serif');
      const bodyFamily = getCssToken('--font-text', 'sans-serif');
      const cardX = 56;
      const cardW = W - 112;
      const innerMaxW = cardW - 72;

      // Top Tamil Couplet Slab (always LTR)
      ctx.direction = 'ltr';
      const l1Size = fitSingleLineFont(ctx, kural.l1, innerMaxW, 38, 22, 400, tamilFamily);
      const l2Size = fitSingleLineFont(ctx, kural.l2, innerMaxW, 38, 22, 400, tamilFamily);
      const kuralFontSize = Math.min(l1Size, l2Size);
      const kuralLineGap = Math.round(kuralFontSize * 1.5);
      const topCardH = 112 + kuralLineGap * 2 + 28;

      ctx.fillStyle = cSangu;
      ctx.beginPath();
      ctx.roundRect(cardX, 60, cardW, topCardH, 14);
      ctx.fill();
      ctx.strokeStyle = cVenkalam;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = cVenkalam;
      ctx.font = `600 24px ${bodyFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`${t.appName} · ${t.kural} ${formatNum(langCode, kural.n)}`, W / 2, 114);

      ctx.fillStyle = cMai;
      ctx.font = `400 ${kuralFontSize}px ${tamilFamily}`;
      ctx.fillText(kural.l1, W / 2, 114 + kuralLineGap);
      ctx.fillText(kural.l2, W / 2, 114 + kuralLineGap * 2);

      // Bottom Title + Full Takeaway Card (RTL-aware, zero truncation)
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      const titleBlock = fitWrappedTextBlock(ctx, titleText, innerMaxW, 2, 32, 22, 600, bodyFamily, 1.3);
      const takeawayBlock = fitWrappedTextBlock(ctx, script.c, innerMaxW, 5, 28, 20, 400, bodyFamily, 1.4);

      const bottomPadTop = 44;
      const gapAfterTitle = 22;
      const gapBeforeTag = 26;
      const tagHeight = 28;
      const bottomPadBottom = 38;
      const bottomCardH =
        bottomPadTop +
        titleBlock.totalHeight +
        gapAfterTitle +
        takeawayBlock.totalHeight +
        gapBeforeTag +
        tagHeight +
        bottomPadBottom;
      const bottomCardY = H - 60 - bottomCardH;

      ctx.fillStyle = cKarungal;
      ctx.beginPath();
      ctx.roundRect(cardX, bottomCardY, cardW, bottomCardH, 14);
      ctx.fill();
      ctx.strokeStyle = cVenkalam;
      ctx.lineWidth = 3;
      ctx.stroke();

      let cursorY = bottomCardY + bottomPadTop + titleBlock.fontSize;
      ctx.fillStyle = cManjal;
      ctx.font = `600 ${titleBlock.fontSize}px ${bodyFamily}`;
      ctx.textAlign = 'center';
      for (const line of titleBlock.lines) {
        ctx.fillText(line, W / 2, cursorY);
        cursorY += titleBlock.lineHeight;
      }

      cursorY += gapAfterTitle - (titleBlock.lineHeight - titleBlock.fontSize);
      ctx.fillStyle = cOnKarungal;
      ctx.font = `400 ${takeawayBlock.fontSize}px ${bodyFamily}`;
      for (const line of takeawayBlock.lines) {
        ctx.fillText(line, W / 2, cursorY);
        cursorY += takeawayBlock.lineHeight;
      }

      ctx.fillStyle = cManjal;
      ctx.font = `600 22px ${bodyFamily}`;
      ctx.fillText(t.appName, W / 2, bottomCardY + bottomCardH - bottomPadBottom);

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `thirukkural-${kural.n}-poster.png`;
      a.click();
      setPosterSaved(true);
      setTimeout(() => setPosterSaved(false), 4000);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="kv-sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={t.grownUps}>
      <div className="kv-card w-full max-w-md max-h-[90dvh] overflow-y-auto space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
          <h2 className="kv-text-title text-mai">{r.share} · {t.grownUps}</h2>
          <button
            type="button"
            onClick={onClose}
            className="kv-btn min-w-[44px] px-3"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Share Preview Card (9:16 artwork + frosted Kalvettu overlay) */}
        <div className="space-y-2">
          <div className="kv-text-caption font-semibold text-mai-soft text-start">
            {r.sharePreview}
          </div>
          <div className="kv-reel-stage relative w-full max-w-[240px] mx-auto aspect-[9/16] rounded-kv-card overflow-hidden border border-line shadow-lift flex flex-col justify-between p-3">
            {kural.infographic && (
              <img
                src={kural.infographic}
                alt={titleText}
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div className="kv-reel-scrim-top absolute inset-x-0 top-0 h-20 pointer-events-none" />
            <div className="kv-reel-scrim-bottom absolute inset-x-0 bottom-0 h-3/5 pointer-events-none" />

            <div className="relative z-10 flex items-center justify-between gap-1.5">
              <span className="kv-reel-hud px-2.5 py-1 rounded-kv-bead kv-text-caption font-semibold">
                {t.kural} #{formatNum(langCode, kural.n)}
              </span>
              <span className="kv-reel-hud px-2.5 py-1 rounded-kv-bead kv-text-caption font-semibold">
                thirukkuralforkids.com
              </span>
            </div>

            <div className="relative z-10 kv-reel-hud rounded-kv-tile p-3 space-y-1.5 text-start">
              <div className="kv-text-caption font-semibold text-manjal">
                {titleText}
              </div>
              <div className="kv-text-verse-m text-on-karungal" dir="ltr" lang="ta">
                {kural.l1}
                <br />
                {kural.l2}
              </div>
              <p className="kv-text-caption text-on-karungal-soft">
                {script.ct || script.c}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenRemix?.();
            }}
            className="kv-btn kv-btn--primary w-full"
          >
            <Sparkles className="w-5 h-5" />
            <span>{langCode === 'en-US' ? 'Remix Video Card' : `${r.navCreate} · ${t.makeHeading}`}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={handleNativeShare} className="kv-btn w-full">
              <Share2 className="w-4 h-4" />
              <span>{t.shareLink}</span>
            </button>

            <button type="button" onClick={handleCopy} className="kv-btn w-full">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? t.copied : t.copyLink}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadPoster}
            disabled={exporting}
            className="kv-btn w-full"
          >
            {posterSaved ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            <span>{posterSaved ? t.posterSaved : t.downloadPoster}</span>
          </button>

          <button type="button" onClick={onToggleBedtime} className="kv-btn w-full">
            {bedtime ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{bedtime ? r.dayTheme : r.nightLabel} · {t.nightTheme}</span>
          </button>

          {canInstall && (
            <button type="button" onClick={onInstall} className="kv-btn w-full">
              <Download className="w-4 h-4" />
              <span>{t.installApp}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onResetProgress();
              setResetDone(true);
              setTimeout(() => setResetDone(false), 3000);
            }}
            className="kv-btn kv-btn--quiet w-full"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{resetDone ? 'Progress cleared' : t.resetProgress}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
