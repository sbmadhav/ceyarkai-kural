#!/usr/bin/env python3
"""
Dedicated-project (`thirukkural-for-kids-app`) Google Cloud Chirp 3: HD Tamil
(`ta-IN-Chirp3-HD-Aoede`) synthesizer & Cloudflare R2 uploader for the Starter 60
Kids' Favorites (~$0.99 total for all 60 Kurals).

NEVER touches `sbmadhav-vedic-math`. Uses `x-goog-user-project: thirukkural-for-kids-app`.

Usage:
  python3 scripts/batch_audio_starter60_ta_chirp3_r2.py --kurals 64
  python3 scripts/batch_audio_starter60_ta_chirp3_r2.py --all
"""

from __future__ import annotations

import argparse
import base64
import fcntl
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
GCP_PROJECT = "thirukkural-for-kids-app"
TTS_ENDPOINT = "https://texttospeech.googleapis.com/v1/text:synthesize"
VOICE_NAME = "ta-IN-Chirp3-HD-Aoede"
BCP47 = "ta-IN"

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


def get_access_token() -> str:
    return subprocess.check_output(
        ["gcloud", "auth", "print-access-token"],
        text=True,
    ).strip()


def clean_text(text: str) -> str:
    if not text:
        return ""
    text = EMOJI_RE.sub("", text)
    text = text.replace("\u2014", ", ").replace("$", "")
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


def synth_chirp3(text: str, out_mp3: Path, token: str) -> None:
    payload = json.dumps({
        "input": {"text": text},
        "voice": {
            "languageCode": BCP47,
            "name": VOICE_NAME,
        },
        "audioConfig": {
            "audioEncoding": "MP3",
            "speakingRate": 0.96,
            "sampleRateHertz": 24000,
        },
    }).encode("utf-8")

    for attempt in range(1, 5):
        req = urllib.request.Request(
            TTS_ENDPOINT,
            data=payload,
            headers={
                "Authorization": f"Bearer {token}",
                "x-goog-user-project": GCP_PROJECT,
                "Content-Type": "application/json; charset=utf-8",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                body = json.loads(resp.read().decode("utf-8"))
                audio_bytes = base64.b64decode(body["audioContent"])
                out_mp3.write_bytes(audio_bytes)
                return
        except urllib.error.HTTPError as e:
            err_txt = e.read().decode("utf-8", errors="ignore")
            if attempt == 4:
                raise RuntimeError(f"Chirp3 HTTP {e.code}: {err_txt[:220]}")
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


def process_kural(knum: int, loc: dict[str, Any], en_meta: dict[str, Any] | None, token: str) -> dict[str, Any]:
    seg1_txt = clean_text(f"{loc.get('h', '')} {loc.get('s', '')}")
    seg3_txt = clean_text(f"{loc.get('ct', '') or loc.get('c', '')} {loc.get('m', '')}")

    ta_clip = ensure_tamil_clip(knum, en_meta)
    with tempfile.TemporaryDirectory(prefix=f"ta_c3_{knum:04d}_") as td:
        td_path = Path(td)
        s1_mp3 = td_path / "s1.mp3"
        s3_mp3 = td_path / "s3.mp3"
        s1_wav = td_path / "s1.wav"
        s3_wav = td_path / "s3.wav"
        sil_wav = td_path / "sil.wav"
        out_mp3 = td_path / "out.mp3"

        synth_chirp3(seg1_txt, s1_mp3, token)
        synth_chirp3(seg3_txt, s3_mp3, token)

        subprocess.run([FFMPEG_BIN, "-y", "-i", str(s1_mp3), "-ac", "1", "-ar", "24000", str(s1_wav)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        subprocess.run([FFMPEG_BIN, "-y", "-i", str(s3_mp3), "-ac", "1", "-ar", "24000", str(s3_wav)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        subprocess.run([FFMPEG_BIN, "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", "0.35", str(sil_wav)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        d1 = get_duration(s1_wav)
        if ta_clip and ta_clip.exists():
            d_ta = get_duration(ta_clip)
            concat_list = td_path / "concat.txt"
            concat_list.write_text(
                f"file '{s1_wav}'\nfile '{sil_wav}'\nfile '{ta_clip}'\nfile '{sil_wav}'\nfile '{s3_wav}'\n",
                encoding="utf-8",
            )
            k_start = d1 + 0.35
            k_end = d1 + 0.35 + d_ta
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

        r2_key = f"audio/kural_{knum:04d}_{BCP47}_v4.mp3"
        upload_to_r2(out_mp3, r2_key)

    return {
        "url": f"/r2/{r2_key}",
        "dur": round(total_dur, 2),
        "kuralStart": round(k_start, 2),
        "kuralEnd": round(k_end, 2),
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--kurals", default="", help="comma-separated kural numbers, e.g. 64")
    ap.add_argument("--all", action="store_true", help="process all 60 Starter Kurals")
    args = ap.parse_args()

    if args.kurals:
        targets = [int(x.strip()) for x in args.kurals.split(",") if x.strip()]
    elif args.all:
        targets = list(STARTER_60)
    else:
        raise SystemExit("Pass --kurals 64 or --all")

    token = get_access_token()
    manifest_data = read_manifest_locked()
    chapter_cache: dict[int, dict[str, Any]] = {}
    updates: list[tuple[int, str, dict[str, Any]]] = []
    t0 = time.time()

    for idx, knum in enumerate(targets, 1):
        ch = (knum - 1) // 10 + 1
        if ch not in chapter_cache:
            ch_path = CHAPTERS_DIR / f"ch_{ch:03d}.json"
            chapter_cache[ch] = json.loads(ch_path.read_text(encoding="utf-8"))
        k_obj = next(k for k in chapter_cache[ch]["kurals"] if k["n"] == knum)
        loc = k_obj["locales"][BCP47]
        en_meta = manifest_data.get(str(knum), {}).get("en-US")

        entry = process_kural(knum, loc, en_meta, token)
        k_obj.setdefault("audio", {})[BCP47] = entry
        updates.append((knum, BCP47, entry))
        print(f"  [CHIRP3 ta-IN] {idx}/{len(targets)} K{knum:04d} -> {entry['url']} ({entry['dur']}s)", flush=True)

    update_manifest_locked(updates)
    for ch, doc in chapter_cache.items():
        ch_path = CHAPTERS_DIR / f"ch_{ch:03d}.json"
        ch_path.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(f"[CHIRP3 ta-IN DONE] {len(updates)} tracks uploaded & synced in {time.time()-t0:.1f}s", flush=True)


if __name__ == "__main__":
    main()
