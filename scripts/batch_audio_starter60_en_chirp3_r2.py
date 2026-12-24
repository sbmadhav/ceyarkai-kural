#!/usr/bin/env python3
"""
Dedicated-project (`thirukkural-for-kids-app`) Google Cloud Chirp 3: HD English
(`en-US-Chirp3-HD-Aoede`) synthesizer & Cloudflare R2 uploader for the Starter 60
Kids' Favorites, matching the exact voice & pacing of Kurals 61–1,330.

NEVER touches `sbmadhav-vedic-math`. Exclusively uses `x-goog-user-project: thirukkural-for-kids-app`.

Usage:
  python3 scripts/batch_audio_starter60_en_chirp3_r2.py --kurals 1,64,100
  python3 scripts/batch_audio_starter60_en_chirp3_r2.py --all
"""

from __future__ import annotations

import argparse
import base64
import concurrent.futures
import fcntl
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
GCP_PROJECT = "thirukkural-for-kids-app"
TTS_ENDPOINT = "https://texttospeech.googleapis.com/v1/text:synthesize"
VOICE_NAME = "en-US-Chirp3-HD-Aoede"
BCP47 = "en-US"
AUDIO_VERSION_SUFFIX = "v3"
CHIRP3_USD_PER_MILLION_CHARS = 30.0

R2_BUCKET = "thirukkural-assets"
R2_ORIGIN = "https://thirukkural-for-kids.sbmadhav.workers.dev"
MANIFEST_OUT = ROOT / "data" / "r2_audio_manifest.json"
MANIFEST_LOCK_FILE = ROOT / "data" / ".r2_audio_manifest.lock"
CHAPTERS_DIR = ROOT / "web" / "public" / "data" / "chapters"
WEB_DIR = ROOT / "web"
TA_CLIPS_DIR = Path("/tmp/tamil_kural_clips")
TA_CLIPS_DIR.mkdir(parents=True, exist_ok=True)
FFMPEG_BIN = shutil.which("ffmpeg") or "ffmpeg"
FFPROBE_BIN = shutil.which("ffprobe") or "ffprobe"
WRANGLER_BIN = shutil.which("wrangler")

STARTER_60 = [
    1, 11, 12, 14, 15, 16, 17, 20,
    64, 66, 69, 71, 72, 74, 79, 80,
    81, 82, 86, 91, 92, 93, 95, 96, 98, 99, 100,
    101, 102, 103, 104, 107, 108, 109,
    151, 152, 158, 159,
    241, 244,
    291, 292, 293, 294, 295, 298, 300,
    301, 305, 306,
    314, 317, 320,
    391, 392, 393, 396, 397, 398, 400,
]

EMOJI_RE = re.compile(r"[\U00010000-\U0010ffff\u2600-\u27bf]", flags=re.UNICODE)
ALL_CAPS_WORD_RE = re.compile(r"\b[A-Z]{2,}\b")
INTERJECTION_FIXES: list[tuple[re.Pattern[str], str]] = [
    # Prevent TTS from spelling "Ew" as "E-W"; replace with kid-friendly "Yuck"
    (re.compile(r"\bEw+\b"), "Yuck"),
    (re.compile(r"\bew+\b"), "yuck"),
    (re.compile(r"\bEW+\b"), "Yuck"),
]


class TokenManager:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._token = ""
        self._ts = 0.0

    def get(self) -> str:
        with self._lock:
            if not self._token or time.time() - self._ts > 1200:
                self._token = subprocess.check_output(
                    ["gcloud", "auth", "print-access-token"],
                    text=True,
                ).strip()
                self._ts = time.time()
            return self._token

    def invalidate(self) -> None:
        with self._lock:
            self._token = ""
            self._ts = 0.0


TOK = TokenManager()


def _decap_all_caps(text: str) -> str:
    """Convert ALL-CAPS words (e.g. CRASH, DO, MY, WET PAINT) to natural case so TTS won't spell them out."""
    def _repl(match: re.Match[str]) -> str:
        word = match.group(0)
        start = match.start()
        prefix = text[:start].rstrip()
        if not prefix or prefix[-1] in '.!?"\u201c\u2018:':
            return word.capitalize()
        return word.lower()

    return ALL_CAPS_WORD_RE.sub(_repl, text)


def clean_text(text: str) -> str:
    if not text:
        return ""
    text = EMOJI_RE.sub("", text)
    # Normalize interjections that Neural TTS spells letter-by-letter
    for pattern, repl in INTERJECTION_FIXES:
        text = pattern.sub(repl, text)
    # De-capitalize ALL-CAPS words so TTS never spells them as acronyms
    text = _decap_all_caps(text)
    # Clean dashes & ellipses without creating double-punctuation pauses (e.g. "!—" -> "! ")
    text = re.sub(r"([!?.,;:])\s*[\u2014\u2013]\s*", r"\1 ", text)
    text = re.sub(r"\s*[\u2014\u2013]\s*", ", ", text)
    text = re.sub(r"\u2026|\.{2,}", ", ", text)
    text = text.replace("$", "")
    text = re.sub(r",\s*,+", ",", text)
    return re.sub(r"\s{2,}", " ", text).strip()


def get_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            FFPROBE_BIN, "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def read_manifest_locked() -> dict[str, dict[str, Any]]:
    if not MANIFEST_OUT.exists():
        return {}
    with MANIFEST_LOCK_FILE.open("w") as lf:
        fcntl.flock(lf, fcntl.LOCK_SH)
        try:
            return json.loads(MANIFEST_OUT.read_text(encoding="utf-8"))
        finally:
            fcntl.flock(lf, fcntl.LOCK_UN)


def update_manifest_locked(updates: list[tuple[int, str, dict[str, Any]]]) -> None:
    with MANIFEST_LOCK_FILE.open("w") as lf:
        fcntl.flock(lf, fcntl.LOCK_EX)
        try:
            data = json.loads(MANIFEST_OUT.read_text(encoding="utf-8")) if MANIFEST_OUT.exists() else {}
            for knum, bcp47, entry in updates:
                data.setdefault(str(knum), {})[bcp47] = entry
            tmp = MANIFEST_OUT.with_suffix(".tmp")
            tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            tmp.replace(MANIFEST_OUT)
        finally:
            fcntl.flock(lf, fcntl.LOCK_UN)


def ensure_tamil_clip(knum: int, en_meta: dict[str, Any] | None) -> Path | None:
    clip_path = TA_CLIPS_DIR / f"kural_{knum:04d}.wav"
    if not clip_path.exists() and en_meta:
        k_start = float(en_meta.get("kuralStart", 0))
        k_end = float(en_meta.get("kuralEnd", 0))
        en_url = f"{R2_ORIGIN}{en_meta['url']}"
        if k_end > k_start:
            tmp_clip = TA_CLIPS_DIR / f".tmp_{knum:04d}_{os.getpid()}.wav"
            res = subprocess.run(
                [
                    FFMPEG_BIN, "-y",
                    "-ss", f"{k_start:.3f}",
                    "-to", f"{k_end:.3f}",
                    "-i", en_url,
                    "-ac", "1", "-ar", "24000",
                    str(tmp_clip),
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            if res.returncode == 0 and tmp_clip.exists():
                tmp_clip.replace(clip_path)
    return clip_path if clip_path.exists() else None


def synth_chirp3(text: str, out_mp3: Path) -> None:
    payload = json.dumps({
        "input": {"text": text},
        "voice": {
            "languageCode": BCP47,
            "name": VOICE_NAME,
        },
        "audioConfig": {
            "audioEncoding": "MP3",
            "sampleRateHertz": 24000,
        },
    }).encode("utf-8")

    for attempt in range(1, 6):
        req = urllib.request.Request(
            TTS_ENDPOINT,
            data=payload,
            headers={
                "Authorization": f"Bearer {TOK.get()}",
                "x-goog-user-project": GCP_PROJECT,
                "Content-Type": "application/json; charset=utf-8",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                body = json.loads(resp.read().decode("utf-8"))
                audio_bytes = base64.b64decode(body["audioContent"])
                out_mp3.write_bytes(audio_bytes)
                return
        except urllib.error.HTTPError as e:
            err_txt = e.read().decode("utf-8", errors="ignore")
            if e.code == 401:
                TOK.invalidate()
                time.sleep(1.0)
                continue
            if attempt == 5:
                raise RuntimeError(f"Chirp3 HTTP {e.code}: {err_txt[:220]}")
            time.sleep(2.0 * attempt)
        except Exception:
            if attempt == 5:
                raise
            time.sleep(2.0 * attempt)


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
    raise RuntimeError(f"R2 upload failed for {r2_key}: {res.stderr[:180]}")


def process_kural(
    knum: int,
    loc: dict[str, Any],
    en_meta: dict[str, Any] | None,
) -> tuple[int, dict[str, Any], int]:
    seg1_txt = clean_text(f"{loc.get('h', '')} {loc.get('s', '')}")
    seg3_txt = clean_text(f"{loc.get('ct', '') or loc.get('c', '')} {loc.get('m', '')}")
    chars_used = len(seg1_txt) + len(seg3_txt)

    ta_clip = ensure_tamil_clip(knum, en_meta)
    with tempfile.TemporaryDirectory(prefix=f"en_c3_{knum:04d}_") as td:
        td_path = Path(td)
        s1_mp3 = td_path / "s1.mp3"
        s3_mp3 = td_path / "s3.mp3"
        s1_wav = td_path / "s1.wav"
        s3_wav = td_path / "s3.wav"
        sil_wav = td_path / "sil.wav"
        out_mp3 = td_path / "out.mp3"

        synth_chirp3(seg1_txt, s1_mp3)
        synth_chirp3(seg3_txt, s3_mp3)

        subprocess.run([FFMPEG_BIN, "-y", "-i", str(s1_mp3), "-ac", "1", "-ar", "24000", str(s1_wav)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        subprocess.run([FFMPEG_BIN, "-y", "-i", str(s3_mp3), "-ac", "1", "-ar", "24000", str(s3_wav)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        subprocess.run([FFMPEG_BIN, "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", "0.32", str(sil_wav)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        d1 = get_duration(s1_wav)
        if ta_clip and ta_clip.exists():
            d_ta = get_duration(ta_clip)
            concat_list = td_path / "concat.txt"
            concat_list.write_text(
                f"file '{s1_wav}'\nfile '{sil_wav}'\nfile '{ta_clip}'\nfile '{sil_wav}'\nfile '{s3_wav}'\n",
                encoding="utf-8",
            )
            k_start = d1 + 0.32
            k_end = d1 + 0.32 + d_ta
        else:
            concat_list = td_path / "concat.txt"
            concat_list.write_text(
                f"file '{s1_wav}'\nfile '{sil_wav}'\nfile '{s3_wav}'\n",
                encoding="utf-8",
            )
            k_start = d1
            k_end = d1

        subprocess.run(
            [FFMPEG_BIN, "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list), "-ac", "1", "-ar", "24000", "-b:a", "64k", str(out_mp3)],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        total_dur = get_duration(out_mp3)

        r2_key = f"audio/kural_{knum:04d}_{BCP47}_{AUDIO_VERSION_SUFFIX}.mp3"
        upload_to_r2(out_mp3, r2_key)

    return (
        knum,
        {
            "url": f"/r2/{r2_key}",
            "dur": round(total_dur, 2),
            "kuralStart": round(k_start, 2),
            "kuralEnd": round(k_end, 2),
        },
        chars_used,
    )


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--kurals", default="", help="comma-separated kural numbers, e.g. 1,64,100")
    ap.add_argument("--all", action="store_true", help="process all 60 Starter Kurals")
    ap.add_argument("--workers", type=int, default=4, help="concurrent workers (default: 4)")
    ap.add_argument("--dry-run", action="store_true", help="print sanitized text, char count, and estimated cost without synthesizing")
    args = ap.parse_args()

    if args.kurals:
        targets = [int(x.strip()) for x in args.kurals.split(",") if x.strip()]
    elif args.all:
        targets = list(STARTER_60)
    else:
        raise SystemExit("Pass --kurals 1,64,100 or --all")

    manifest_data = read_manifest_locked()
    chapter_cache: dict[int, dict[str, Any]] = {}
    jobs: list[tuple[int, dict[str, Any], dict[str, Any] | None]] = []

    for knum in targets:
        ch = (knum - 1) // 10 + 1
        if ch not in chapter_cache:
            ch_path = CHAPTERS_DIR / f"ch_{ch:03d}.json"
            chapter_cache[ch] = json.loads(ch_path.read_text(encoding="utf-8"))
        k_obj = next(k for k in chapter_cache[ch]["kurals"] if k["n"] == knum)
        loc = k_obj["locales"][BCP47]
        en_meta = manifest_data.get(str(knum), {}).get(BCP47)
        jobs.append((knum, loc, en_meta))

    if args.dry_run:
        total_chars = 0
        for knum, loc, _ in jobs:
            s1 = clean_text(f"{loc.get('h', '')} {loc.get('s', '')}")
            s3 = clean_text(f"{loc.get('ct', '') or loc.get('c', '')} {loc.get('m', '')}")
            total_chars += len(s1) + len(s3)
        est_cost = total_chars / 1_000_000 * CHIRP3_USD_PER_MILLION_CHARS
        print(f"[DRY-RUN] {len(jobs)} Kurals | voice={VOICE_NAME} | project={GCP_PROJECT} | chars={total_chars:,} | est_cost=${est_cost:.4f}")
        return

    # Warm token before fanning out
    TOK.get()

    t0 = time.time()
    updates: list[tuple[int, str, dict[str, Any]]] = []
    total_chars = 0
    errors: list[str] = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        fut_map = {
            pool.submit(process_kural, knum, loc, en_meta): knum
            for knum, loc, en_meta in jobs
        }
        done = 0
        for fut in concurrent.futures.as_completed(fut_map):
            knum = fut_map[fut]
            try:
                res_knum, entry, chars_used = fut.result()
                total_chars += chars_used
                ch = (res_knum - 1) // 10 + 1
                k_obj = next(k for k in chapter_cache[ch]["kurals"] if k["n"] == res_knum)
                k_obj.setdefault("audio", {})[BCP47] = entry
                updates.append((res_knum, BCP47, entry))
                done += 1
                print(
                    f"  [CHIRP3 en-US] {done}/{len(jobs)} K{res_knum:04d} -> {entry['url']} ({entry['dur']}s, {chars_used} chars)",
                    flush=True,
                )
            except Exception as exc:
                errors.append(f"K{knum:04d}: {exc}")
                print(f"  [ERR CHIRP3 en-US] K{knum:04d}: {exc}", flush=True)

    if updates:
        update_manifest_locked(updates)
        for ch, doc in chapter_cache.items():
            ch_path = CHAPTERS_DIR / f"ch_{ch:03d}.json"
            ch_path.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    est_cost = total_chars / 1_000_000 * CHIRP3_USD_PER_MILLION_CHARS
    print(
        f"[CHIRP3 en-US DONE] {len(updates)}/{len(jobs)} tracks uploaded & synced | errors={len(errors)} | "
        f"chars={total_chars:,} | est_cost=${est_cost:.4f} | elapsed={time.time()-t0:.1f}s",
        flush=True,
    )
    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
