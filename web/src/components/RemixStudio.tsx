import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Download, Lock, Share2, Square, Sparkles, Video } from 'lucide-react';
import type { KuralAudioTrack, KuralItem, KuralLocaleScript } from '../types';

interface RemixStudioProps {
  kural: KuralItem;
  script: KuralLocaleScript;
  audioTrack: KuralAudioTrack | null;
  rtl: boolean;
}

const STICKERS = ['🌟', '💛', '🦜', '🪷', '🎉', '🔥'];

export const RemixStudio: React.FC<RemixStudioProps> = ({ kural, script, audioTrack, rtl }) => {
  const [layout, setLayout] = useState<'pip' | 'split'>('pip');
  const [thought, setThought] = useState('My favorite wisdom from Thiruvalluvar! ✨');
  const [sticker, setSticker] = useState('🌟');
  const [camActive, setCamActive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);

  // Parent-Gated Share state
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

  // Load Nano Banana infographic image into memory for canvas drawing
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

  // Cleanup camera on unmount
  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  // Live 9:16 Canvas compositor loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 540;
    const H = 960;

    const drawFrame = () => {
      // Background gradient using Kural's palette
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, kural.pal[0] || '#FFD166');
      grad.addColorStop(1, kural.pal[1] || '#118AB2');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Draw infographic (full frame for PiP, top half for Split-Screen)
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

      // Draw camera or playful avatar reaction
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
          ctx.font = '88px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('😄🎙️', W / 2, H * 0.72);
          ctx.fillStyle = 'rgba(255,255,255,0.82)';
          ctx.font = '600 20px system-ui, sans-serif';
          ctx.fillText('Enable Camera for Live Reaction', W / 2, H * 0.80);
        }
        ctx.restore();
      } else {
        // Circular PiP bubble in top-right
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
          ctx.fillStyle = '#118AB2';
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
          ctx.font = '56px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('😄', cx, cy + 20);
        }
        ctx.restore();
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#FFD166';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Top golden Olai Chuvadi Tamil couplet pill
      ctx.fillStyle = 'rgba(255, 248, 231, 0.94)';
      ctx.beginPath();
      ctx.roundRect(22, 24, layout === 'pip' ? W - 190 : W - 44, 114, 22);
      ctx.fill();
      ctx.fillStyle = '#B45309';
      ctx.font = '700 16px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`THIRUKKURAL #${kural.n} · KIDS OF ALL AGES`, 38, 52);
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText(kural.l1.slice(0, 38), 38, 84);
      ctx.fillText(kural.l2.slice(0, 38), 38, 114);

      // Sticker stamp
      ctx.font = '54px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sticker, 64, H - 188);

      // Bottom Thought + Branded Watermark Banner
      ctx.fillStyle = 'rgba(255, 248, 231, 0.95)';
      ctx.beginPath();
      ctx.roundRect(22, H - 156, W - 44, 132, 24);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.textAlign = rtl ? 'right' : 'left';
      const tx = rtl ? W - 40 : 40;
      ctx.fillText(`“${thought.slice(0, 44)}”`, tx, H - 108);
      ctx.fillStyle = '#475569';
      ctx.font = '600 16px system-ui, sans-serif';
      ctx.fillText(script.c.slice(0, 56), tx, H - 70);
      ctx.fillStyle = '#118AB2';
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('🦜 Thirukkural for kids of all ages · #Thirukkural', 40, H - 38);

      rafRef.current = requestAnimationFrame(drawFrame);
    };

    rafRef.current = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafRef.current);
  }, [kural, script, layout, thought, sticker, camActive, rtl]);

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
      alert('Camera access was declined or unavailable — you can still record using the playful avatar mode!');
    }
  };

  const startRecording = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setRecordedUrl(null);
    setRecordedBlob(null);

    const canvasStream = canvas.captureStream(30);
    // Attach microphone track if camera/mic is active
    streamRef.current?.getAudioTracks().forEach((t) => canvasStream.addTrack(t));

    // Also play Kural Chirp 3: HD audio while recording if available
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
    if (Number(gateInput.trim()) === gateA * gateB) {
      setGateUnlocked(true);
    }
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Live 9:16 Compositor Canvas */}
        <div className="lg:col-span-5 flex flex-col items-center gap-3">
          <div className="relative w-full max-w-[330px] aspect-[9/16] rounded-[2rem] overflow-hidden border-4 border-[#FFD166] shadow-xl bg-[#118AB2]">
            <canvas ref={canvasRef} width={540} height={960} className="w-full h-full object-cover" />
            {recording && (
              <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-[#EF476F] text-white text-xs font-bold animate-pulse">
                ● REC 0:{String(recSeconds).padStart(2, '0')}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              onClick={toggleCamera}
              className="bouncy-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#FFF8E7] border-2 border-[#118AB2] text-[#118AB2]"
            >
              {camActive ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
              {camActive ? 'Turn Off Cam' : 'Turn On Reaction Cam'}
            </button>

            {!recording ? (
              <button
                onClick={startRecording}
                className="bouncy-btn inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold bg-[#EF476F] text-white"
              >
                <Video className="w-4 h-4" />
                Record 9:16 Remix
              </button>
            ) : (
              <button
                onClick={stopRecording}
                className="bouncy-btn inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold bg-slate-900 text-white"
              >
                <Square className="w-4 h-4" />
                Stop ({recSeconds}s)
              </button>
            )}
          </div>
        </div>

        {/* Remix Studio Controls */}
        <div className="lg:col-span-7 storybook-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wide text-[#118AB2]">
                100% On-Device · Zero Uploads
              </span>
              <h2 className="text-lg font-extrabold text-slate-900">
                Creator Video Remix Studio
              </h2>
            </div>
            <Sparkles className="w-6 h-6 text-[#FFB703]" />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">Camera Blend Layout</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setLayout('pip')}
                className={`py-2 px-3 rounded-2xl text-xs font-bold border-2 ${
                  layout === 'pip'
                    ? 'bg-[#FFD166] border-[#EAB308] text-slate-900'
                    : 'bg-[#FFF8E7] border-[#F3E3BE] text-slate-600'
                }`}
              >
                🫧 PiP Reaction Bubble
              </button>
              <button
                onClick={() => setLayout('split')}
                className={`py-2 px-3 rounded-2xl text-xs font-bold border-2 ${
                  layout === 'split'
                    ? 'bg-[#FFD166] border-[#EAB308] text-slate-900'
                    : 'bg-[#FFF8E7] border-[#F3E3BE] text-slate-600'
                }`}
              >
                📱 Split-Screen Duet
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">Add Your Thought on Top of Kural #{kural.n}</label>
            <input
              type="text"
              value={thought}
              onChange={(e) => setThought(e.target.value)}
              maxLength={60}
              className="w-full px-3.5 py-2.5 rounded-2xl border-2 border-[#F3E3BE] bg-[#FFF8E7] text-sm font-medium focus:outline-none focus:border-[#118AB2]"
              placeholder="Share what this Kural means to you..."
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">Pick a Fun Sticker Stamp</label>
            <div className="flex flex-wrap gap-2">
              {STICKERS.map((s) => (
                <button
                  key={s}
                  onClick={() => setSticker(s)}
                  className={`w-11 h-11 rounded-2xl text-xl flex items-center justify-center border-2 ${
                    sticker === s
                      ? 'bg-[#FFD166] border-[#118AB2] scale-105'
                      : 'bg-[#FFF8E7] border-[#F3E3BE]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {recordedUrl && (
            <div className="p-4 rounded-2xl bg-[#ECFDF5] border-2 border-[#06D6A0] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-emerald-900">
                  🎉 Your 9:16 Remix Video is Ready!
                </span>
                <button
                  onClick={openParentGate}
                  className="bouncy-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#118AB2] text-white"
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

      {/* Parent-Gated Share Modal */}
      {gateOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="storybook-card max-w-sm w-full rounded-3xl p-6 space-y-4 text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFD166] text-xs font-extrabold text-slate-900">
              <Lock className="w-3.5 h-3.5" />
              Grown-Up Share Gate (COPPA-Safe)
            </div>
            {!gateUnlocked ? (
              <form onSubmit={checkGate} className="space-y-3">
                <h3 className="text-base font-extrabold">Ask a parent to unlock sharing!</h3>
                <p className="text-sm text-slate-600">
                  What is <strong className="text-lg text-slate-900">{gateA} × {gateB}</strong>?
                </p>
                <input
                  type="number"
                  value={gateInput}
                  onChange={(e) => setGateInput(e.target.value)}
                  className="w-full text-center text-lg font-bold py-2 rounded-2xl border-2 border-[#118AB2] bg-[#FFF8E7]"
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
                    className="flex-1 py-2 rounded-2xl text-xs font-bold bg-[#118AB2] text-white"
                  >
                    Unlock
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                <h3 className="text-base font-extrabold text-emerald-700">Unlocked! Ready to Share 🚀</h3>
                <p className="text-xs text-slate-600">
                  Export your 9:16 vertical video to Instagram Reels, YouTube Shorts, TikTok, or WhatsApp.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={triggerNativeShare}
                    className="bouncy-btn inline-flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-xs font-bold bg-[#EF476F] text-white"
                  >
                    <Share2 className="w-4 h-4" />
                    Share Sheet
                  </button>
                  <button
                    onClick={triggerDownload}
                    className="bouncy-btn inline-flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-xs font-bold bg-[#06D6A0] text-slate-900"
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
