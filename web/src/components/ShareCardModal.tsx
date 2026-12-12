import React, { useState } from 'react';
import { Check, Copy, Download, Lock, MessageCircle, Share2, Video, X } from 'lucide-react';
import type { KuralItem, KuralLocaleScript } from '../types';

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
  const shareText = `🦜 Thirukkural #${kural.n} — ${kural.t}\n\n${kural.l1}\n${kural.l2}\n\n💡 ${script.c}\n${shareUrl}`;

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

      // Top Tamil Couplet Card
      ctx.fillStyle = 'rgba(255, 248, 231, 0.95)';
      ctx.beginPath();
      ctx.roundRect(56, 64, W - 112, 248, 40);
      ctx.fill();
      ctx.fillStyle = '#B45309';
      ctx.font = '800 28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🦜 THIRUKKURAL FOR KIDS OF ALL AGES · #${kural.n}`, W / 2, 126);
      ctx.fillStyle = '#0F172A';
      ctx.font = '800 38px system-ui, sans-serif';
      ctx.fillText(kural.l1, W / 2, 198);
      ctx.fillText(kural.l2, W / 2, 258);

      // Bottom Meaning Card
      ctx.fillStyle = 'rgba(26, 31, 54, 0.88)';
      ctx.beginPath();
      ctx.roundRect(56, H - 300, W - 112, 236, 40);
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.font = '800 30px system-ui, sans-serif';
      ctx.fillText(kural.t.slice(0, 48), W / 2, H - 224);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 28px system-ui, sans-serif';
      ctx.fillText(script.c.slice(0, 62), W / 2, H - 156);
      ctx.fillStyle = '#06D6A0';
      ctx.font = '700 24px system-ui, sans-serif';
      ctx.fillText('#Thirukkural #ThirukkuralForKidsOfAllAges', W / 2, H - 96);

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
