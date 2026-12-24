import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, RotateCcw, Share2, Square, Video } from 'lucide-react';
import type { KuralAudioTrack, KuralItem, KuralLocaleScript } from '../types';
import { fitSingleLineFont, fitWrappedTextBlock } from '../utils/canvasText';
import { formatNum, getCssToken, getUiStrings } from '../utils/i18n';
import { resolveAudioUrl, type VoiceMode } from '../utils/voiceMode';

interface MakeViewProps {
  kural: KuralItem;
  script: KuralLocaleScript;
  audioTrack: KuralAudioTrack | null;
  langCode: string;
  voiceMode: VoiceMode;
  isRtl: boolean;
  onOpenGrownUps: () => void;
}

type StickerId = 'sun' | 'lotus' | 'akaram' | 'lamp';

const STICKERS: { id: StickerId; label: string }[] = [
  { id: 'akaram', label: 'Akaram' },
  { id: 'sun', label: 'Sun' },
  { id: 'lotus', label: 'Lotus' },
  { id: 'lamp', label: 'Lamp' },
];

function drawSticker(ctx: CanvasRenderingContext2D, sticker: StickerId, x: number, y: number) {
  const cSangu = getCssToken('--sangu');
  const cManjal = getCssToken('--manjal');
  const cVenkalam = getCssToken('--venkalam');
  const cKaavi = getCssToken('--kaavi');
  const cPatina = getCssToken('--patina');

  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fillStyle = cSangu;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = cVenkalam;
  ctx.stroke();

  if (sticker === 'sun') {
    ctx.fillStyle = cManjal;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = cVenkalam;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
      ctx.lineTo(Math.cos(a) * 23, Math.sin(a) * 23);
      ctx.stroke();
    }
  } else if (sticker === 'lotus') {
    ctx.fillStyle = cKaavi;
    ctx.beginPath();
    ctx.ellipse(0, -4, 7, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cManjal;
    ctx.beginPath();
    ctx.ellipse(-11, 2, 6, 12, -0.55, 0, Math.PI * 2);
    ctx.ellipse(11, 2, 6, 12, 0.55, 0, Math.PI * 2);
    ctx.fill();
  } else if (sticker === 'akaram') {
    ctx.fillStyle = cPatina;
    ctx.font = `400 28px ${getCssToken('--font-verse', 'serif')}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('அ', 0, 2);
  } else {
    ctx.fillStyle = cVenkalam;
    ctx.beginPath();
    ctx.ellipse(0, 8, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cManjal;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(8, -4, 0, 4);
    ctx.quadraticCurveTo(-8, -4, 0, -14);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Kalvettu Make Mode for ages 9 to 12 (Section 7.5):
 * - 3 numbered steps: 1. Your thought (60 max + live counter), 2. Pick a sticker, 3. Where does your face go?
 * - Inline status message if camera denied (zero window.alert!)
 * - Full-height Instagram/Snapchat-style live recording preview while recording
 * - Token-only canvas drawing (zero hardcoded hex) + RTL-aware text direction
 */
export const MakeView: React.FC<MakeViewProps> = ({
  kural,
  script,
  audioTrack,
  langCode,
  voiceMode,
  isRtl,
  onOpenGrownUps,
}) => {
  const t = getUiStrings(langCode);
  const [failedAudioUrl, setFailedAudioUrl] = useState<string | null>(null);
  const resolvedAudioUrl = resolveAudioUrl(audioTrack?.url, kural.n, langCode, voiceMode);
  const effectiveAudioUrl =
    resolvedAudioUrl && failedAudioUrl === resolvedAudioUrl
      ? (audioTrack?.url ?? null)
      : resolvedAudioUrl;
  const [thought, setThought] = useState('Wisdom I want to remember today');
  const [sticker, setSticker] = useState<StickerId>('akaram');
  const [faceSpot, setFaceSpot] = useState<'corner' | 'bottom'>('corner');
  const [camActive, setCamActive] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);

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
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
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
      const cOlai = getCssToken('--olai');
      const cSangu = getCssToken('--sangu');
      const cMai = getCssToken('--mai');
      const cMaiSoft = getCssToken('--mai-soft');
      const cKarungal = getCssToken('--karungal');
      const cOnKarungal = getCssToken('--on-karungal');
      const cManjal = getCssToken('--manjal');
      const cVenkalam = getCssToken('--venkalam');
      const cPatina = getCssToken('--patina');
      const tamilFam = getCssToken('--font-verse', 'serif');
      const uiFam = getCssToken('--font-text', 'sans-serif');

      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, kural.pal[0] || cOlai);
      grad.addColorStop(1, kural.pal[1] || cKarungal);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      const img = imgRef.current;
      const artH = faceSpot === 'bottom' ? H / 2 : H;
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

      if (faceSpot === 'bottom') {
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
          ctx.fillStyle = cKarungal;
          ctx.fillRect(0, H / 2, W, H / 2);
          ctx.fillStyle = cOnKarungal;
          ctx.font = `600 18px ${uiFam}`;
          ctx.textAlign = 'center';
          ctx.fillText(t.youLive, W / 2, H * 0.72);
        }
        ctx.restore();
      } else if (hasLiveVid) {
        const cx = isRtl ? 92 : W - 92;
        const cy = 112;
        const r = 64;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        const scale = Math.max((r * 2) / vid.videoWidth, (r * 2) / vid.videoHeight);
        const dw = vid.videoWidth * scale;
        const dh = vid.videoHeight * scale;
        ctx.drawImage(vid, cx - dw / 2, cy - dh / 2, dw, dh);
        ctx.restore();
        ctx.lineWidth = 4;
        ctx.strokeStyle = cManjal;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Top Tamil Couplet Card (always LTR)
      ctx.direction = 'ltr';
      const topCardW = faceSpot === 'corner' && hasLiveVid ? W - 190 : W - 44;
      const topCardX = faceSpot === 'corner' && hasLiveVid && isRtl ? 168 : 22;
      const topInnerW = topCardW - 32;
      const taSize = Math.min(
        fitSingleLineFont(ctx, kural.l1, topInnerW, 18, 12, 400, tamilFam),
        fitSingleLineFont(ctx, kural.l2, topInnerW, 18, 12, 400, tamilFam)
      );

      ctx.fillStyle = cSangu;
      ctx.beginPath();
      ctx.roundRect(topCardX, 24, topCardW, 114, 14);
      ctx.fill();
      ctx.strokeStyle = cVenkalam;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = cVenkalam;
      ctx.font = `600 13px ${uiFam}`;
      ctx.textAlign = 'start';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`${t.kural} ${formatNum(langCode, kural.n)}`, topCardX + 16, 48);
      ctx.fillStyle = cMai;
      ctx.font = `400 ${taSize}px ${tamilFam}`;
      ctx.fillText(kural.l1, topCardX + 16, 80);
      ctx.fillText(kural.l2, topCardX + 16, 108);

      // Bottom Thought + Takeaway Banner (RTL-aware, zero slicing)
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      const bannerW = W - 44;
      const bannerInnerW = bannerW - 36;
      const thoughtBlock = fitWrappedTextBlock(ctx, thought, bannerInnerW, 2, 19, 13, 600, uiFam, 1.3);
      const takeawayBlock = fitWrappedTextBlock(ctx, script.c, bannerInnerW, 4, 15, 11, 400, uiFam, 1.35);

      const bannerH = 22 + thoughtBlock.totalHeight + 10 + takeawayBlock.totalHeight + 32;
      const bannerY = H - 22 - bannerH;

      drawSticker(ctx, sticker, isRtl ? W - 62 : 62, bannerY - 42);

      ctx.fillStyle = cSangu;
      ctx.beginPath();
      ctx.roundRect(22, bannerY, bannerW, bannerH, 14);
      ctx.fill();
      ctx.strokeStyle = cVenkalam;
      ctx.lineWidth = 2;
      ctx.stroke();

      const tx = isRtl ? W - 40 : 40;
      ctx.textAlign = 'start';
      let cy = bannerY + 20 + thoughtBlock.fontSize;
      ctx.fillStyle = cMai;
      ctx.font = `600 ${thoughtBlock.fontSize}px ${uiFam}`;
      for (const line of thoughtBlock.lines) {
        ctx.fillText(line, tx, cy);
        cy += thoughtBlock.lineHeight;
      }

      cy += 8;
      ctx.fillStyle = cMaiSoft;
      ctx.font = `400 ${takeawayBlock.fontSize}px ${uiFam}`;
      for (const line of takeawayBlock.lines) {
        ctx.fillText(line, tx, cy);
        cy += takeawayBlock.lineHeight;
      }

      ctx.fillStyle = cPatina;
      ctx.font = `600 12px ${uiFam}`;
      ctx.fillText(t.appName, tx, bannerY + bannerH - 14);

      rafRef.current = requestAnimationFrame(drawFrame);
    };

    rafRef.current = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafRef.current);
  }, [kural, script, faceSpot, thought, sticker, camActive, isRtl, langCode, t]);

  const toggleCamera = async () => {
    setCamError(null);
    if (camActive) {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
      setCamActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 480, height: 480 },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamActive(true);
    } catch {
      setCamError(t.cameraUnavailable);
      setCamActive(false);
    }
  };

  const startRecording = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setRecordedUrl(null);
    setRecSec(0);

    const stream = canvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const rec = new MediaRecorder(stream, { mimeType: mime });
    const chunks: Blob[] = [];

    rec.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: mime });
      setRecordedUrl(URL.createObjectURL(blob));
      setRecording(false);
      audioElRef.current?.pause();
    };

    recorderRef.current = rec;
    rec.start();
    setRecording(true);
    if (audioElRef.current && audioTrack) {
      audioElRef.current.currentTime = 0;
      audioElRef.current.play().catch(() => {});
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => setRecSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [recording]);

  const fmtRec = `0:${String(recSec).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      <video ref={videoRef} muted playsInline className="hidden" />
      {effectiveAudioUrl && (
        <audio
          ref={audioElRef}
          src={effectiveAudioUrl}
          className="hidden"
          onError={() => {
            if (
              voiceMode === 'kid' &&
              langCode === 'en-US' &&
              resolvedAudioUrl &&
              audioTrack?.url &&
              resolvedAudioUrl !== audioTrack.url &&
              failedAudioUrl !== resolvedAudioUrl
            ) {
              setFailedAudioUrl(resolvedAudioUrl);
            }
          }}
        />
      )}

      <h1 className="kv-text-display-m text-mai">{t.makeHeading}</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live Preview Canvas (full phone-height recording stage) */}
        <div className="lg:col-span-5 flex flex-col items-center gap-3">
          <div className="kv-stage w-full max-w-sm items-center">
            {recording && (
              <div className="w-full flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-kv-bead bg-kaavi text-on-kaavi kv-text-caption">
                  <span>{t.recordingChip}</span>
                  <span className="kv-time" dir="ltr">
                    {fmtRec}
                  </span>
                </span>
                <span className="kv-text-caption text-on-karungal-soft">{t.youLive}</span>
              </div>
            )}

            <canvas
              ref={canvasRef}
              width={540}
              height={960}
              className="w-full rounded-kv-leaf border border-karungal-line"
            />

            {recording && (
              <p className="kv-text-caption text-on-karungal-soft text-center">
                {t.previewNote}
              </p>
            )}
          </div>

          {recording && (
            <div className="w-full max-w-sm space-y-3">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={stopRecording}
                  className="kv-btn kv-btn--mark"
                >
                  <Square className="w-4 h-4" />
                  <span>{t.stopRecording}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopRecording();
                    setRecordedUrl(null);
                    setRecSec(0);
                  }}
                  className="kv-btn"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{t.startOver}</span>
                </button>
                <button type="button" onClick={toggleCamera} className="kv-btn">
                  {camActive ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
                  <span>{camActive ? t.hideMyFace : t.showMyFace}</span>
                </button>
              </div>
              <p className="kv-text-caption text-mai-soft text-center">
                {t.deviceOnlyFooter}
              </p>
            </div>
          )}
        </div>

        {/* 3 Numbered Steps (hidden while recording so the live preview takes focus) */}
        {!recording && (
          <div className="lg:col-span-7 space-y-4">
            <div className="kv-card space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="make-thought" className="kv-text-label text-mai">
                  {t.stepThought}
                </label>
                <span className="kv-text-caption text-mai-soft kv-time" dir="ltr">
                  {thought.length} / 60
                </span>
              </div>
              <input
                id="make-thought"
                type="text"
                maxLength={60}
                value={thought}
                onChange={(e) => setThought(e.target.value)}
                className="w-full min-h-[48px] px-3 py-2 rounded-kv-tile bg-olai border border-line-strong text-mai kv-text-body"
              />
            </div>

            <div className="kv-card space-y-3">
              <div className="kv-text-label text-mai">{t.stepSticker}</div>
              <div className="flex flex-wrap gap-2">
                {STICKERS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={sticker === s.id}
                    onClick={() => setSticker(s.id)}
                    className={`min-h-[44px] px-4 py-2 rounded-kv-bead border-2 kv-text-label ${
                      sticker === s.id
                        ? 'bg-manjal text-on-manjal border-mai'
                        : 'bg-olai text-mai border-line-strong'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="kv-card space-y-3">
              <div className="kv-text-label text-mai">{t.stepFace}</div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={faceSpot === 'corner'}
                  onClick={() => setFaceSpot('corner')}
                  className={`min-h-[44px] px-4 py-2 rounded-kv-bead border-2 kv-text-label ${
                    faceSpot === 'corner'
                      ? 'bg-manjal text-on-manjal border-mai'
                      : 'bg-olai text-mai border-line-strong'
                  }`}
                >
                  {t.faceCorner}
                </button>
                <button
                  type="button"
                  aria-pressed={faceSpot === 'bottom'}
                  onClick={() => setFaceSpot('bottom')}
                  className={`min-h-[44px] px-4 py-2 rounded-kv-bead border-2 kv-text-label ${
                    faceSpot === 'bottom'
                      ? 'bg-manjal text-on-manjal border-mai'
                      : 'bg-olai text-mai border-line-strong'
                  }`}
                >
                  {t.faceBottom}
                </button>
                <button type="button" onClick={toggleCamera} className="kv-btn">
                  {camActive ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
                  <span>{camActive ? t.hideMyFace : t.showMyFace}</span>
                </button>
              </div>
              {camError && (
                <p className="kv-text-caption text-kaavi" role="status">
                  {camError}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startRecording}
                className="kv-btn kv-btn--mark"
              >
                <Video className="w-5 h-5" />
                <span>{t.recordMyCard}</span>
              </button>
              <span className="kv-text-caption text-mai-soft">
                {t.deviceOnlyFooter}
              </span>
            </div>

            {recordedUrl && (
              <div className="kv-card space-y-3">
                <video
                  src={recordedUrl}
                  controls
                  playsInline
                  className="w-full max-w-xs rounded-kv-leaf border border-line-strong"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onOpenGrownUps}
                    className="kv-btn kv-btn--primary"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>{t.showGrownUpShare}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecordedUrl(null)}
                    className="kv-btn"
                  >
                    {t.backToCard}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
