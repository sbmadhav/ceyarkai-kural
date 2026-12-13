import React, { useState } from 'react';
import { Check, Copy, Download, Lock, MessageCircle, Share2, Video, X } from 'lucide-react';
import type { KuralItem, KuralLocaleScript } from '../types';
import { fitSingleLineFont, fitWrappedTextBlock } from '../utils/canvasText';

interface ShareCardModalProps {
  open: boolean;
  onClose: () => void;
  kural: KuralItem;
  script: KuralLocaleScript;
  langCode: string;
  onOpenRemixStudio: () => void;
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  open,
  onClose,
  kural,
  script,
  langCode,
  onOpenRemixStudio,
}) => {
  const [gateA] = useState(() => Math.floor(Math.random() * 5) + 4);
  const [gateB] = useState(() => Math.floor(Math.random() * 5) + 3);
  const [answer, setAnswer] = useState('');
  const [unlocked, setUnlocked] = useState(() => sessionStorage.getItem('kural_parent_unlocked') === '1');
  const [copied, setCopied] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  if (!open) return null;

  const shareUrl = `${window.location.origin}/?kural=${kural.n}&lang=${encodeURIComponent(langCode)}`;
  const shareText = `Thirukkural #${kural.n} — ${kural.t}\n\n${kural.l1}\n${kural.l2}\n\n${script.c}\n${shareUrl}`;

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(answer.trim()) === gateA * gateB) {
      sessionStorage.setItem('kural_parent_unlocked', '1');
      setUnlocked(true);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: `Thirukkural #${kural.n} — ${kural.t}`,
        text: shareText,
        url: shareUrl,
      });
    } else {
      handleCopy();
    }
  };

  const handleDownloadPoster = async () => {
    setExportingPng(true);
    try {
      const W = 1080;
      const H = 1920;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, kural.pal[0] || '#FFD166');
      grad.addColorStop(1, kural.pal[1] || '#118AB2');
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

      const tamilFamily = '"Noto Serif Tamil", "Noto Sans Tamil", Georgia, serif';
      const bodyFamily = '"Plus Jakarta Sans", "Noto Sans Tamil", system-ui, sans-serif';
      const cardX = 56;
      const cardW = W - 112;
      const innerMaxW = cardW - 72;

      // Top Tamil Couplet Card — dynamically sized so neither Venpa line ever overflows
      const l1Size = fitSingleLineFont(ctx, kural.l1, innerMaxW, 38, 22, 700, tamilFamily);
      const l2Size = fitSingleLineFont(ctx, kural.l2, innerMaxW, 38, 22, 700, tamilFamily);
      const kuralFontSize = Math.min(l1Size, l2Size);
      const kuralLineGap = Math.round(kuralFontSize * 1.48);
      const topCardH = 112 + kuralLineGap * 2 + 28;

      ctx.fillStyle = 'rgba(255, 251, 241, 0.96)';
      ctx.beginPath();
      ctx.roundRect(cardX, 60, cardW, topCardH, 36);
      ctx.fill();
      ctx.strokeStyle = '#D9B46A';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#8C4A1C';
      ctx.font = `800 26px ${bodyFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`THIRUKKURAL FOR KIDS OF ALL AGES · #${kural.n}`, W / 2, 118);

      ctx.fillStyle = '#221B16';
      ctx.font = `700 ${kuralFontSize}px ${tamilFamily}`;
      ctx.fillText(kural.l1, W / 2, 118 + kuralLineGap);
      ctx.fillText(kural.l2, W / 2, 118 + kuralLineGap * 2);

      // Bottom Title + Full Takeaway Card — dynamically wrapped & auto-sized (ZERO truncation)
      const titleBlock = fitWrappedTextBlock(ctx, kural.t, innerMaxW, 2, 32, 22, 800, bodyFamily, 1.28);
      const takeawayBlock = fitWrappedTextBlock(ctx, script.c, innerMaxW, 5, 28, 20, 600, bodyFamily, 1.36);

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

      ctx.fillStyle = 'rgba(34, 27, 22, 0.90)';
      ctx.beginPath();
      ctx.roundRect(cardX, bottomCardY, cardW, bottomCardH, 36);
      ctx.fill();
      ctx.strokeStyle = 'rgba(217, 180, 106, 0.65)';
      ctx.lineWidth = 3;
      ctx.stroke();

      let cursorY = bottomCardY + bottomPadTop + titleBlock.fontSize;
      ctx.fillStyle = '#F3C969';
      ctx.font = `800 ${titleBlock.fontSize}px ${bodyFamily}`;
      ctx.textAlign = 'center';
      for (const line of titleBlock.lines) {
        ctx.fillText(line, W / 2, cursorY);
        cursorY += titleBlock.lineHeight;
      }

      cursorY += gapAfterTitle - (titleBlock.lineHeight - titleBlock.fontSize);
      ctx.fillStyle = '#FFFDF7';
      ctx.font = `600 ${takeawayBlock.fontSize}px ${bodyFamily}`;
      for (const line of takeawayBlock.lines) {
        ctx.fillText(line, W / 2, cursorY);
        cursorY += takeawayBlock.lineHeight;
      }

      ctx.fillStyle = '#6AD5D1';
      ctx.font = `700 22px ${bodyFamily}`;
      ctx.fillText('#Thirukkural · #ThirukkuralForKidsOfAllAges', W / 2, bottomCardY + bottomCardH - bottomPadBottom);

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `thirukkural-${kural.n}-poster.png`;
      a.click();
    } finally {
      setExportingPng(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="storybook-card max-w-md w-full rounded-[2rem] p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFD166] text-xs font-extrabold text-slate-900">
            <Lock className="w-3.5 h-3.5" />
            Parent-Gated Share Hub
          </span>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-amber-100" aria-label="Close share modal">
            <X className="w-4 h-4 text-slate-700" />
          </button>
        </div>

        {!unlocked ? (
          <form onSubmit={handleUnlock} className="space-y-4 text-center py-2">
            <h3 className="font-display text-xl font-bold text-slate-900">Quick Grown-Up Check</h3>
            <p className="text-sm text-slate-600">
              Solve <strong className="text-lg text-slate-900">{gateA} × {gateB}</strong> to unlock sharing &amp; poster exports (COPPA-safe).
            </p>
            <input
              type="number"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Enter answer"
              autoFocus
              className="w-full text-center text-lg font-extrabold py-2.5 rounded-2xl border-2 border-[#118AB2] bg-[#FFF8E7] focus:outline-none"
            />
            <button
              type="submit"
              className="bouncy-btn w-full py-3 rounded-2xl bg-[#118AB2] text-white text-sm font-extrabold"
            >
              Unlock Sharing
            </button>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-[#FFF8E7] border border-[#F3D99B] space-y-1">
              <div className="text-xs font-extrabold text-[#118AB2]">Kural #{kural.n} · {kural.t}</div>
              <div className="font-tamil text-xs font-bold text-slate-900">
                {kural.l1} / {kural.l2}
              </div>
            </div>

            <button
              onClick={handleDownloadPoster}
              disabled={exportingPng}
              className="bouncy-btn w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-[#FFD166] text-slate-900 text-sm font-extrabold"
            >
              <Download className="w-4 h-4" />
              {exportingPng ? 'Rendering 1080×1920 Poster...' : 'Download 9:16 Infographic Poster (PNG)'}
            </button>

            <button
              onClick={() => {
                onClose();
                onOpenRemixStudio();
              }}
              className="bouncy-btn w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-[#EF476F] text-white text-sm font-extrabold"
            >
              <Video className="w-4 h-4" />
              Blend Your Reaction Video (Remix Studio)
            </button>

            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={handleNativeShare}
                className="bouncy-btn flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-[#118AB2] text-white text-xs font-extrabold"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noreferrer"
                className="bouncy-btn flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-[#25D366] text-white text-xs font-extrabold"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </a>
              <button
                onClick={handleCopy}
                className="bouncy-btn flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-white border-2 border-[#EED7A1] text-slate-800 text-xs font-extrabold"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
