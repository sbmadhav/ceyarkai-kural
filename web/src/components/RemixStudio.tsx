import React, { useEffect, useRef, useState } from 'react';
import { fitSingleLineFont, fitWrappedTextBlock } from '../utils/canvasText';
import {
  Award,
  Camera,
  CameraOff,
  CheckCircle2,
  CircleDot,
  Columns2,
  Download,
  Lock,
  Share2,
  Sparkles,
  Square,
  Video,
} from 'lucide-react';
import type { KuralAudioTrack, KuralItem, KuralLocaleScript } from '../types';

interface RemixStudioProps {
  kural: KuralItem;
  script: KuralLocaleScript;
  audioTrack: KuralAudioTrack | null;
  rtl: boolean;
}

type SealId = 'sunburst' | 'lotus' | 'akaram' | 'crown';

const SEALS: { id: SealId; label: string; color: string; accent: string }[] = [
  { id: 'sunburst', label: 'Sunburst', color: '#FFD166', accent: '#B45309' },
  { id: 'lotus', label: 'Lotus', color: '#F472B6', accent: '#9D174D' },
  { id: 'akaram', label: 'Tamil அ', color: '#118AB2', accent: '#FFD166' },
  { id: 'crown', label: 'Wisdom Seal', color: '#06D6A0', accent: '#065F46' },
];

function drawVectorSeal(ctx: CanvasRenderingContext2D, seal: SealId, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 248, 231, 0.96)';
  ctx.fill();
  ctx.lineWidth = 3.5;

  if (seal === 'sunburst') {
    ctx.strokeStyle = '#F59E0B';
    ctx.stroke();
    ctx.fillStyle = '#FFB703';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 20 : 9;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else if (seal === 'lotus') {
    ctx.strokeStyle = '#EC4899';
    ctx.stroke();
    ctx.fillStyle = '#EF476F';
    ctx.beginPath();
    ctx.ellipse(0, -4, 7, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.ellipse(-11, 2, 6, 12, -0.55, 0, Math.PI * 2);
    ctx.ellipse(11, 2, 6, 12, 0.55, 0, Math.PI * 2);
    ctx.fill();
  } else if (seal === 'akaram') {
    ctx.strokeStyle = '#118AB2';
    ctx.stroke();
    ctx.fillStyle = '#118AB2';
    ctx.font = '800 28px "Noto Sans Tamil", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('அ', 0, 2);
  } else {
    ctx.strokeStyle = '#06D6A0';
    ctx.stroke();
    ctx.fillStyle = '#059669';
    ctx.beginPath();
    ctx.moveTo(-16, 10);
    ctx.lineTo(-12, -10);
    ctx.lineTo(0, -2);
    ctx.lineTo(12, -10);
    ctx.lineTo(16, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export const RemixStudio: React.FC<RemixStudioProps> = ({ kural, script, audioTrack, rtl }) => {
  const [layout, setLayout] = useState<'pip' | 'split'>('pip');
  const [thought, setThought] = useState('My favorite wisdom from Thiruvalluvar!');
  const [seal, setSeal] = useState<SealId>('akaram');
  const [camActive, setCamActive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);

  const [gateOpen, setGateOpen] = useState(false);
  const [gateA, setGateA] = useState(7);
  const [gateB, setGateB] = useState(4);
  const [gateInput, setGateInput] = useState('');
  const [gateUnlocked, setGateUnlocked] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const rafRef = useRef<number>(0);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!kural.infographic) {
      imgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = kural.infographic;
    img.onload = () => {
      imgRef.current = img;
    };
  }, [kural.infographic]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 540;
    const H = 960;

    const drawFrame = () => {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, kural.pal[0] || '#FFD166');
      grad.addColorStop(1, kural.pal[1] || '#118AB2');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      const img = imgRef.current;
      const artH = layout === 'split' ? H / 2 : H;
      if (img && img.complete) {
        const scale = Math.max(W / img.width, artH / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, artH);
        ctx.clip();
        ctx.drawImage(img, (W - dw) / 2, (artH - dh) / 2, dw, dh);
        ctx.restore();
      }

      const vid = videoRef.current;
      const hasLiveVid = camActive && vid && vid.readyState >= 2;

      if (layout === 'split') {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, H / 2, W, H / 2);
        ctx.clip();
        if (hasLiveVid) {
          const scale = Math.max(W / vid.videoWidth, (H / 2) / vid.videoHeight);
          const dw = vid.videoWidth * scale;
          const dh = vid.videoHeight * scale;
          ctx.drawImage(vid, (W - dw) / 2, H / 2 + (H / 2 - dh) / 2, dw, dh);
        } else {
          const camGrad = ctx.createLinearGradient(0, H / 2, W, H);
          camGrad.addColorStop(0, '#0F172A');
          camGrad.addColorStop(1, '#118AB2');
          ctx.fillStyle = camGrad;
          ctx.fillRect(0, H / 2, W, H / 2);
          // Clean vector camera lens ring placeholder
          ctx.strokeStyle = 'rgba(255,209,102,0.85)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(W / 2, H * 0.69, 44, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(W / 2, H * 0.69, 18, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,209,102,0.35)';
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.88)';
          ctx.font = '700 18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Turn On Camera for Live Reaction', W / 2, H * 0.78);
        }
        ctx.restore();
      } else {
        const cx = W - 92;
        const cy = 112;
        const r = 68;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        if (hasLiveVid) {
          const scale = Math.max((r * 2) / vid.videoWidth, (r * 2) / vid.videoHeight);
          const dw = vid.videoWidth * scale;
          const dh = vid.videoHeight * scale;
          ctx.drawImage(vid, cx - dw / 2, cy - dh / 2, dw, dh);
        } else {
          const pipGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
          pipGrad.addColorStop(0, '#0F172A');
          pipGrad.addColorStop(1, '#118AB2');
          ctx.fillStyle = pipGrad;
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
          ctx.strokeStyle = '#FFD166';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, cy - 8, 18, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('CAM READY', cx, cy + 32);
        }
        ctx.restore();
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#FFD166';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Top Golden Scroll Card (auto-fit both Tamil lines with zero slicing)
      const topCardW = layout === 'pip' ? W - 190 : W - 44;
      const topInnerW = topCardW - 32;
      const tamilFam = '"Noto Serif Tamil", "Noto Sans Tamil", Georgia, serif';
      const uiFam = '"Plus Jakarta Sans", "Noto Sans Tamil", system-ui, sans-serif';
      const taSize = Math.min(
        fitSingleLineFont(ctx, kural.l1, topInnerW, 18, 11, 700, tamilFam),
        fitSingleLineFont(ctx, kural.l2, topInnerW, 18, 11, 700, tamilFam)
      );

      ctx.fillStyle = 'rgba(255, 251, 241, 0.95)';
      ctx.beginPath();
      ctx.roundRect(22, 24, topCardW, 114, 22);
      ctx.fill();
      ctx.fillStyle = '#8C4A1C';
      ctx.font = `800 13px ${uiFam}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`THIRUKKURAL #${kural.n} · KIDS OF ALL AGES`, 38, 49);
      ctx.fillStyle = '#221B16';
      ctx.font = `700 ${taSize}px ${tamilFam}`;
      ctx.fillText(kural.l1, 38, 81);
      ctx.fillText(kural.l2, 38, 110);

      // Bottom Thought + Full Wrapped Takeaway Banner (ZERO text clipping)
      const bannerW = W - 44;
      const bannerInnerW = bannerW - 36;
      const thoughtBlock = fitWrappedTextBlock(ctx, `“${thought}”`, bannerInnerW, 2, 19, 13, 700, uiFam, 1.26);
      const takeawayBlock = fitWrappedTextBlock(ctx, script.c, bannerInnerW, 4, 15, 11, 600, uiFam, 1.32);

      const bannerH = 22 + thoughtBlock.totalHeight + 10 + takeawayBlock.totalHeight + 32;
      const bannerY = H - 22 - bannerH;

      // Drawn Vector Seal Badge placed cleanly above the dynamic banner
      drawVectorSeal(ctx, seal, 62, bannerY - 42);

      ctx.fillStyle = 'rgba(255, 251, 241, 0.96)';
      ctx.beginPath();
      ctx.roundRect(22, bannerY, bannerW, bannerH, 24);
      ctx.fill();

      const tx = rtl ? W - 40 : 40;
      ctx.textAlign = rtl ? 'right' : 'left';
      let cy = bannerY + 20 + thoughtBlock.fontSize;
      ctx.fillStyle = '#221B16';
      ctx.font = `700 ${thoughtBlock.fontSize}px ${uiFam}`;
      for (const line of thoughtBlock.lines) {
        ctx.fillText(line, tx, cy);
        cy += thoughtBlock.lineHeight;
      }

      cy += 8;
      ctx.fillStyle = '#5C4938';
      ctx.font = `600 ${takeawayBlock.fontSize}px ${uiFam}`;
      for (const line of takeawayBlock.lines) {
        ctx.fillText(line, tx, cy);
        cy += takeawayBlock.lineHeight;
      }

      ctx.fillStyle = '#0E6B78';
      ctx.font = `800 12px ${uiFam}`;
      ctx.textAlign = 'left';
      ctx.fillText('Thirukkural for kids of all ages · #Thirukkural', 40, bannerY + bannerH - 14);

      rafRef.current = requestAnimationFrame(drawFrame);
    };

    rafRef.current = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafRef.current);
  }, [kural, script, layout, thought, seal, camActive, rtl]);

  const toggleCamera = async () => {
    if (camActive) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCamActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 480, height: 480 },
        audio: true,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamActive(true);
    } catch {
      alert('Camera access was declined or unavailable — you can still record in studio card mode!');
    }
  };

  const startRecording = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setRecordedUrl(null);
    setRecordedBlob(null);

    const canvasStream = canvas.captureStream(30);
    streamRef.current?.getAudioTracks().forEach((t) => canvasStream.addTrack(t));

    if (audioTrack && audioElRef.current) {
      audioElRef.current.currentTime = 0;
      audioElRef.current.play().catch(() => {});
    }

    const chunks: BlobPart[] = [];
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const rec = new MediaRecorder(canvasStream, { mimeType: mime });
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: mime });
      setRecordedBlob(blob);
      setRecordedUrl(URL.createObjectURL(blob));
      audioElRef.current?.pause();
    };
    recorderRef.current = rec;
    rec.start();
    setRecording(true);
    setRecSeconds(0);
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [recording]);

  const openParentGate = () => {
    const a = Math.floor(Math.random() * 6) + 4;
    const b = Math.floor(Math.random() * 6) + 3;
    setGateA(a);
    setGateB(b);
    setGateInput('');
    setGateUnlocked(false);
    setGateOpen(true);
  };

  const checkGate = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(gateInput.trim()) === gateA * gateB) setGateUnlocked(true);
  };

  const triggerDownload = () => {
    if (!recordedUrl) return;
    const a = document.createElement('a');
    a.href = recordedUrl;
    a.download = `thirukkural-${kural.n}-remix.webm`;
    a.click();
  };

  const triggerNativeShare = async () => {
    if (!recordedBlob) return;
    const file = new File([recordedBlob], `thirukkural-${kural.n}-remix.webm`, {
      type: recordedBlob.type,
    });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: `Thirukkural #${kural.n} — ${kural.t}`,
        text: `${kural.l1} / ${kural.l2} — ${thought}`,
        files: [file],
      });
    } else {
      triggerDownload();
    }
  };

  return (
    <div className="space-y-4">
      <video ref={videoRef} muted playsInline className="hidden" />
      {audioTrack && <audio ref={audioElRef} src={audioTrack.url} preload="auto" />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 flex flex-col items-center gap-3">
          <div className="relative w-full max-w-[340px] aspect-[9/16] rounded-[2.2rem] overflow-hidden border-[5px] border-[#FFD166] shadow-2xl bg-[#118AB2]">
            <canvas ref={canvasRef} width={540} height={960} className="w-full h-full object-cover" />
            {recording && (
              <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-[#EF476F] text-white text-xs font-extrabold animate-pulse">
                REC 0:{String(recSeconds).padStart(2, '0')}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              onClick={toggleCamera}
              className="bouncy-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold bg-white border-2 border-[#118AB2] text-[#118AB2]"
            >
              {camActive ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
              {camActive ? 'Turn Off Cam' : 'Turn On Reaction Cam'}
            </button>

            {!recording ? (
              <button
                onClick={startRecording}
                className="bouncy-btn inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-extrabold bg-[#EF476F] text-white"
              >
                <Video className="w-4 h-4" />
                Record 9:16 Remix
              </button>
            ) : (
              <button
                onClick={stopRecording}
                className="bouncy-btn inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-extrabold bg-slate-900 text-white"
              >
                <Square className="w-4 h-4" />
                Stop ({recSeconds}s)
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 storybook-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wide text-[#118AB2]">
                100% On-Device · Zero Uploads
              </span>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Creator Video Remix Studio
              </h2>
            </div>
            <Sparkles className="w-6 h-6 text-[#FFB703]" />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-slate-600">Camera Blend Layout</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setLayout('pip')}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl text-xs font-extrabold border-2 ${
                  layout === 'pip'
                    ? 'bg-[#FFD166] border-amber-500 text-slate-900'
                    : 'bg-[#FFF8E7] border-[#F3E3BE] text-slate-600'
                }`}
              >
                <CircleDot className="w-4 h-4" />
                PiP Reaction Bubble
              </button>
              <button
                onClick={() => setLayout('split')}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl text-xs font-extrabold border-2 ${
                  layout === 'split'
                    ? 'bg-[#FFD166] border-amber-500 text-slate-900'
                    : 'bg-[#FFF8E7] border-[#F3E3BE] text-slate-600'
                }`}
              >
                <Columns2 className="w-4 h-4" />
                Split-Screen Duet
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-slate-600">
              Add Your Thought on Top of Kural #{kural.n}
            </label>
            <input
              type="text"
              value={thought}
              onChange={(e) => setThought(e.target.value)}
              maxLength={60}
              className="w-full px-3.5 py-2.5 rounded-2xl border-2 border-[#F3E3BE] bg-[#FFF8E7] text-sm font-semibold focus:outline-none focus:border-[#118AB2]"
              placeholder="Share what this Kural means to you..."
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-slate-600">Select Vector Seal Stamp</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SEALS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSeal(s.id)}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-2xl text-xs font-extrabold border-2 transition-all ${
                    seal === s.id
                      ? 'bg-[#FFD166] border-[#118AB2] text-slate-900'
                      : 'bg-[#FFF8E7] border-[#F3E3BE] text-slate-700'
                  }`}
                >
                  <Award className="w-3.5 h-3.5" style={{ color: s.accent }} />
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {recordedUrl && (
            <div className="p-4 rounded-2xl bg-[#ECFDF5] border-2 border-[#06D6A0] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Your 9:16 Remix Video is Ready
                </span>
                <button
                  onClick={openParentGate}
                  className="bouncy-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold bg-[#118AB2] text-white"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Parent-Gated Share
                </button>
              </div>
              <video src={recordedUrl} controls playsInline className="w-full max-h-56 rounded-xl bg-black" />
            </div>
          )}
        </div>
      </div>

      {gateOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="storybook-card max-w-sm w-full rounded-3xl p-6 space-y-4 text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFD166] text-xs font-extrabold text-slate-900">
              <Lock className="w-3.5 h-3.5" />
              Grown-Up Share Gate (COPPA-Safe)
            </div>
            {!gateUnlocked ? (
              <form onSubmit={checkGate} className="space-y-3">
                <h3 className="font-display text-lg font-bold">Ask a parent to unlock sharing</h3>
                <p className="text-sm text-slate-600">
                  What is <strong className="text-lg text-slate-900">{gateA} × {gateB}</strong>?
                </p>
                <input
                  type="number"
                  value={gateInput}
                  onChange={(e) => setGateInput(e.target.value)}
                  className="w-full text-center text-lg font-extrabold py-2 rounded-2xl border-2 border-[#118AB2] bg-[#FFF8E7]"
                  placeholder="Enter answer"
                  autoFocus
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setGateOpen(false)}
                    className="flex-1 py-2 rounded-2xl text-xs font-bold bg-slate-100 text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-2xl text-xs font-extrabold bg-[#118AB2] text-white"
                  >
                    Unlock
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                <h3 className="font-display text-lg font-bold text-emerald-700">Unlocked — Ready to Share</h3>
                <p className="text-xs text-slate-600">
                  Export your 9:16 vertical video to Instagram Reels, YouTube Shorts, TikTok, or WhatsApp.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={triggerNativeShare}
                    className="bouncy-btn inline-flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-xs font-extrabold bg-[#EF476F] text-white"
                  >
                    <Share2 className="w-4 h-4" />
                    Share Sheet
                  </button>
                  <button
                    onClick={triggerDownload}
                    className="bouncy-btn inline-flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-xs font-extrabold bg-[#06D6A0] text-slate-900"
                  >
                    <Download className="w-4 h-4" />
                    Save Video
                  </button>
                </div>
                <button
                  onClick={() => setGateOpen(false)}
                  className="text-xs font-semibold text-slate-500 underline"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
