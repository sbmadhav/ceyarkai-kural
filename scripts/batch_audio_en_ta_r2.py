#!/usr/bin/env python3
"""
Resumable batch synthesizer & Cloudflare R2 uploader for `en-US` and `ta-IN`
`Chirp 3: HD (Aoede)` Matched-Persona audio across all 1,330 Kurals (2,660 MP3s).

- Reuses the canonical Tamil Kural WAV once per Kural (`ta-IN-Chirp3-HD-Aoede`).
- Applies spoken-first TTS sanitization before calling Google Cloud TTS (no repeated letters,
  no ALL-CAPS shouting, no em-dashes, no emojis, no inline Tamil inside English).
- Encodes crisp 64 kbps mono MP3s (~250-350 KB each) and uploads directly to Cloudflare R2
  (`thirukkural-assets/audio/kural_XXXX_{bcp47}.mp3`).
- Tracks completed entries in `data/r2_audio_manifest.json` so it is 100% resumable.
- Syncs `web/public/data/chapters/ch_001..133.json` and `web/public/data/manifest.json`.
"""

from __future__ import annotations

import concurrent.futures
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import base64
import io
import wave
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from pipeline.models_and_paths import (
    load_kural_db,
    locale_json_path,
)
from pipeline.validator import ALL_CAPS_WORD_RE, EMOJI_RE, TAMIL_CHAR_RE

SAMPLE_RATE_HZ = 24000
PERSONA = "Aoede"
TARGET_LOCALES = ("en-US", "ta-IN")
R2_BUCKET = "thirukkural-assets"
MANIFEST_OUT = ROOT / "data" / "r2_audio_manifest.json"
WEB_DIR = ROOT / "web"
FFMPEG_BIN = shutil.which("ffmpeg") or "ffmpeg"
WRANGLER_BIN = shutil.which("wrangler")


def _resolve_gcp_project() -> str:
    proj = os.environ.get("GOOGLE_CLOUD_PROJECT") or os.environ.get("GCLOUD_PROJECT")
    if proj:
        return proj.strip()
    return subprocess.check_output(["gcloud", "config", "get-value", "project"], text=True, timeout=15).strip()


PROJECT_ID = _resolve_gcp_project()


class TokenMgr:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._tok = ""
        self._ts = 0.0

    def get(self) -> str:
        with self._lock:
            if not self._tok or time.time() - self._ts > 1200:
                self._tok = subprocess.check_output(
                    ["gcloud", "auth", "print-access-token"], text=True, timeout=20
                ).strip()
                self._ts = time.time()
            return self._tok

    def invalidate(self) -> None:
        with self._lock:
            self._tok = ""
            self._ts = 0.0


TOK = TokenMgr()
MANIFEST_LOCK = threading.Lock()


def sanitize_for_tts(text: str, bcp47: str) -> str:
    if not text:
        return ""
    text = EMOJI_RE.sub("", text)
    text = text.replace("\u2014", ", ").replace("$", "")
    if bcp47 != "ta-IN":
        text = TAMIL_CHAR_RE.sub("", text)
    text = re.sub(r"([A-Za-z])\1{2,}", r"\1\1", text)

    def _decap(m: re.Match) -> str:
        w = m.group(0)
        return w.capitalize() if m.start() == 0 else w.lower()

    text = ALL_CAPS_WORD_RE.sub(_decap, text)
    return re.sub(r"\s{2,}", " ", text).strip()


def synthesize_chirp3_wav(text: str, bcp47: str, voice_name: str) -> bytes:
    clean = text.strip()
    payload = json.dumps({
        "input": {"text": clean},
        "voice": {"languageCode": bcp47, "name": voice_name},
        "audioConfig": {
            "audioEncoding": "LINEAR16",
            "sampleRateHertz": SAMPLE_RATE_HZ,
        },
    }).encode("utf-8")

    for attempt in range(1, 7):
        req = urllib.request.Request(
            "https://texttospeech.googleapis.com/v1/text:synthesize",
            data=payload,
            headers={
                "Authorization": f"Bearer {TOK.get()}",
                "x-goog-user-project": PROJECT_ID,
                "Content-Type": "application/json; charset=utf-8",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            return base64.b64decode(data["audioContent"])
        except urllib.error.HTTPError as e:
            if e.code == 401:
                TOK.invalidate()
                time.sleep(1.0)
                continue
            if e.code in (429, 500, 502, 503, 504):
                time.sleep(min(25.0, 1.5 * (2 ** (attempt - 1))))
                continue
            raise RuntimeError(f"TTS HTTP {e.code} ({voice_name}): {e.read().decode('utf-8', 'ignore')[:250]}") from e
        except Exception:
            if attempt < 6:
                time.sleep(2.0 * attempt)
                continue
            raise
    raise RuntimeError(f"TTS retries exhausted for {voice_name}")


def read_pcm(wav_bytes: bytes) -> tuple[bytes, int, int, int]:
    with wave.open(io.BytesIO(wav_bytes), "rb") as wf:
        return wf.readframes(wf.getnframes()), wf.getnchannels(), wf.getsampwidth(), wf.getframerate()


def upload_to_r2(local_path: Path, r2_key: str) -> None:
    cmd = (
        [WRANGLER_BIN, "r2", "object", "put", f"{R2_BUCKET}/{r2_key}", "--file", str(local_path), "--content-type", "audio/mpeg", "--remote"]
        if WRANGLER_BIN
        else ["npx", "-y", "wrangler", "r2", "object", "put", f"{R2_BUCKET}/{r2_key}", "--file", str(local_path), "--content-type", "audio/mpeg", "--remote"]
    )
    for attempt in range(1, 5):
        res = subprocess.run(cmd, cwd=str(WEB_DIR), stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
        if res.returncode == 0:
            return
        time.sleep(2.0 * attempt)
    raise RuntimeError(f"R2 upload failed for {r2_key}: {res.stderr[:200]}")


def process_kural(
    knum: int,
    db_entry: dict[str, Any],
    manifest_data: dict[str, dict[str, Any]],
) -> tuple[int, int]:
    k_key = str(knum)
    existing = manifest_data.get(k_key, {})
    needed = [loc for loc in TARGET_LOCALES if loc not in existing]
    if not needed:
        return 0, 0

    # Synthesize canonical Tamil Kural couplet once (no artificial comma splitting cross-line compounds)
    ta_json = json.loads(locale_json_path(knum, "ta-IN").read_text(encoding="utf-8"))
    spoken_ta = str(ta_json.get("kural_recitation", {}).get("spoken_tamil_tts", "")).strip()
    if not spoken_ta:
        spoken_ta = f"{db_entry['line1_tamil'].strip()} {db_entry['line2_tamil'].strip()}"
    ta_kural_wav = synthesize_chirp3_wav(spoken_ta, "ta-IN", f"ta-IN-Chirp3-HD-{PERSONA}")
    pcm2, nch, sw, fr = read_pcm(ta_kural_wav)
    bytes_per_sec = fr * nch * sw
    silence_pcm = b"\x00" * (int(fr * 0.32) * nch * sw)
    dur_pause = len(silence_pcm) / bytes_per_sec
    dur2 = len(pcm2) / bytes_per_sec

    uploaded = 0
    with tempfile.TemporaryDirectory(prefix=f"kural_{knum:04d}_") as tmpdir:
        tmp = Path(tmpdir)
        for bcp47 in needed:
            loc_data = json.loads(locale_json_path(knum, bcp47).read_text(encoding="utf-8"))
            voice_name = f"{bcp47}-Chirp3-HD-{PERSONA}"
            seg1_txt = sanitize_for_tts(f"{loc_data['hook_0_to_3s']} {loc_data['story']}", bcp47)
            seg3_txt = sanitize_for_tts(f"{loc_data['meaning']} {loc_data['closing_line']}", bcp47)

            wav1 = synthesize_chirp3_wav(seg1_txt, bcp47, voice_name)
            wav3 = synthesize_chirp3_wav(seg3_txt, bcp47, voice_name)
            pcm1, _, _, _ = read_pcm(wav1)
            pcm3, _, _, _ = read_pcm(wav3)

            stitched = pcm1 + silence_pcm + pcm2 + silence_pcm + pcm3
            dur1 = len(pcm1) / bytes_per_sec
            total_dur = len(stitched) / bytes_per_sec

            wav_path = tmp / f"kural_{knum:04d}_{bcp47}.wav"
            mp3_path = tmp / f"kural_{knum:04d}_{bcp47}.mp3"
            with wave.open(str(wav_path), "wb") as wf:
                wf.setnchannels(nch)
                wf.setsampwidth(sw)
                wf.setframerate(fr)
                wf.writeframes(stitched)

            subprocess.run(
                [FFMPEG_BIN, "-y", "-i", str(wav_path), "-ac", "1", "-b:a", "64k", str(mp3_path)],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )

            r2_key = f"audio/kural_{knum:04d}_{bcp47}.mp3"
            upload_to_r2(mp3_path, r2_key)

            entry = {
                "url": f"/r2/{r2_key}",
                "dur": round(total_dur, 2),
                "kuralStart": round(dur1 + dur_pause, 2),
                "kuralEnd": round(dur1 + dur_pause + dur2, 2),
            }
            with MANIFEST_LOCK:
                manifest_data.setdefault(k_key, {})[bcp47] = entry
            uploaded += 1

    return uploaded, 0


def save_manifest(manifest_data: dict[str, dict[str, Any]]) -> None:
    MANIFEST_OUT.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_OUT.write_text(json.dumps(manifest_data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def sync_to_pwa_data(manifest_data: dict[str, dict[str, Any]]) -> None:
    chapters_dir = ROOT / "web" / "public" / "data" / "chapters"
    pwa_manifest_path = ROOT / "web" / "public" / "data" / "manifest.json"
    pwa_manifest = json.loads(pwa_manifest_path.read_text(encoding="utf-8"))

    audio_kurals: dict[str, list[str]] = pwa_manifest.get("audioKurals", {})
    ch_audio_counts: dict[int, int] = {}

    for ch in range(1, 134):
        ch_path = chapters_dir / f"ch_{ch:03d}.json"
        doc = json.loads(ch_path.read_text(encoding="utf-8"))
        modified = False
        cnt = 0
        for k in doc.get("kurals", []):
            k_str = str(k["n"])
            r2_tracks = manifest_data.get(k_str, {})
            if r2_tracks:
                k.setdefault("audio", {})
                for code, info in r2_tracks.items():
                    if k["audio"].get(code) != info:
                        k["audio"][code] = info
                        modified = True
            if k.get("audio"):
                cnt += len(k["audio"])
                audio_kurals[k_str] = sorted(k["audio"].keys())
        ch_audio_counts[ch] = cnt
        if modified:
            ch_path.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    pwa_manifest["audioKurals"] = audio_kurals
    for c in pwa_manifest.get("chapters", []):
        c["audioCount"] = ch_audio_counts.get(c["ch"], c.get("audioCount", 0))
    pwa_manifest_path.write_text(json.dumps(pwa_manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def main() -> None:
    t0 = time.time()
    kural_db = load_kural_db()
    if MANIFEST_OUT.exists():
        manifest_data: dict[str, dict[str, Any]] = json.loads(MANIFEST_OUT.read_text(encoding="utf-8"))
    else:
        manifest_data = {}

    pending = [
        k for k in range(1, 1331)
        if any(loc not in manifest_data.get(str(k), {}) for loc in TARGET_LOCALES)
    ]
    print(f"[AUDIO-R2] Starting synthesis+upload for {len(pending)} Kurals ({len(pending)*2} max tracks) using project={PROJECT_ID}...", flush=True)

    done_kurals = 0
    total_uploaded = 0
    errors = 0

    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
        futs = {pool.submit(process_kural, k, kural_db[k], manifest_data): k for k in pending}
        for fut in concurrent.futures.as_completed(futs):
            k = futs[fut]
            done_kurals += 1
            try:
                up, _ = fut.result()
                total_uploaded += up
            except Exception as exc:
                errors += 1
                print(f"[ERR] Kural {k:04d}: {exc}", flush=True)

            if done_kurals % 25 == 0 or done_kurals == len(pending):
                with MANIFEST_LOCK:
                    save_manifest(manifest_data)
                elapsed = time.time() - t0
                rate = total_uploaded / max(elapsed, 0.1)
                print(
                    f"[PROGRESS] kurals={done_kurals}/{len(pending)} tracks_uploaded={total_uploaded} "
                    f"errors={errors} elapsed={elapsed:.1f}s ({rate:.2f} tracks/s)",
                    flush=True,
                )

    save_manifest(manifest_data)
    sync_to_pwa_data(manifest_data)
    print(
        f"[DONE] Synthesized & uploaded {total_uploaded} tracks across {len(manifest_data)}/1330 Kurals "
        f"(errors={errors}) in {time.time() - t0:.1f}s. Synced all 133 chapter JSONs & manifest.json.",
        flush=True,
    )


if __name__ == "__main__":
    main()
