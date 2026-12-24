#!/usr/bin/env python3
"""
$0-cost expressive Microsoft Neural TTS re-recorder for the Starter 60 Kids' Favorites
across en-US, ta-IN, mr-IN, hi-IN (240 crisp ~30s tracks) -> Cloudflare R2.

Reads the freshly rewritten modern-kid stories directly from web/public/data/chapters/ch_XXX.json,
stitches the canonical Chirp 3: HD Tamil Kural clip in the middle, uploads to R2, and updates
data/r2_audio_manifest.json + web/public/data/chapters/ch_XXX.json.

Usage:
  /tmp/marathi-tts-venv/bin/python scripts/batch_audio_starter60_r2.py
"""

from __future__ import annotations

import asyncio
import fcntl
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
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

VOICES: dict[str, tuple[str, str]] = {
    "en-US": ("en-US-AnaNeural", "-2%"),
    "ta-IN": ("ta-IN-PallaviNeural", "-4%"),
    "mr-IN": ("mr-IN-AarohiNeural", "-4%"),
    "hi-IN": ("hi-IN-SwaraNeural", "-4%"),
}

EMOJI_RE = re.compile(r"[\U00010000-\U0010ffff\u2600-\u27bf]", flags=re.UNICODE)
ALL_CAPS_WORD_RE = re.compile(r"\b[A-Z]{2,}\b")
INTERJECTION_FIXES: list[tuple[re.Pattern[str], str]] = [
    # en-US-AnaNeural spells "Ew" as "E-W"; replace with kid-friendly "Yuck"
    (re.compile(r"\bEw+\b"), "Yuck"),
    (re.compile(r"\bew+\b"), "yuck"),
    (re.compile(r"\bEW+\b"), "Yuck"),
]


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


def update_manifest_locked(updates: list[tuple[int, str, dict[str, Any]]]) -> dict[str, dict[str, Any]]:
    with MANIFEST_LOCK_FILE.open("w") as lf:
        fcntl.flock(lf, fcntl.LOCK_EX)
        try:
            data = json.loads(MANIFEST_OUT.read_text(encoding="utf-8")) if MANIFEST_OUT.exists() else {}
            for knum, bcp47, entry in updates:
                data.setdefault(str(knum), {})[bcp47] = entry
            tmp = MANIFEST_OUT.with_suffix(".tmp")
            tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            tmp.replace(MANIFEST_OUT)
            return data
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


async def synth_edge(text: str, out_mp3: Path, voice: str, rate: str) -> None:
    for attempt in range(1, 5):
        try:
            comm = edge_tts.Communicate(text, voice=voice, rate=rate)
            await comm.save(str(out_mp3))
            if out_mp3.exists() and out_mp3.stat().st_size > 1024:
                return
        except Exception:
            if attempt == 4:
                raise
            await asyncio.sleep(1.5 * attempt)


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


async def process_one(
    sem: asyncio.Semaphore,
    knum: int,
    bcp47: str,
    loc: dict[str, Any],
    en_meta: dict[str, Any] | None,
) -> tuple[int, str, dict[str, Any]]:
    voice, rate = VOICES[bcp47]
    # Crisp ~30s playful story -> canonical Tamil Kural -> simple 1-sentence meaning
    seg1_txt = clean_text(f"{loc.get('h', '')} {loc.get('s', '')}")
    seg3_txt = clean_text(f"{loc.get('ct', '') or loc.get('c', '')} {loc.get('m', '')}")

    async with sem:
        ta_clip = await asyncio.to_thread(ensure_tamil_clip, knum, en_meta)
        with tempfile.TemporaryDirectory(prefix=f"s60_{knum:04d}_{bcp47}_") as td:
            td_path = Path(td)
            s1_mp3 = td_path / "s1.mp3"
            s3_mp3 = td_path / "s3.mp3"
            s1_wav = td_path / "s1.wav"
            s3_wav = td_path / "s3.wav"
            sil_wav = td_path / "sil.wav"
            out_mp3 = td_path / "out.mp3"

            await asyncio.gather(
                synth_edge(seg1_txt, s1_mp3, voice, rate),
                synth_edge(seg3_txt, s3_mp3, voice, rate),
            )

            def _stitch_and_upload() -> dict[str, Any]:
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
                # Use v2 key so immutable R2 CDN cache serves the fresh kid-friendly audio immediately
                r2_key = f"audio/kural_{knum:04d}_{bcp47}_v2.mp3"
                upload_to_r2(out_mp3, r2_key)
                return {
                    "url": f"/r2/{r2_key}",
                    "dur": round(total_dur, 2),
                    "kuralStart": round(k_start, 2),
                    "kuralEnd": round(k_end, 2),
                }

            entry = await asyncio.to_thread(_stitch_and_upload)
            return knum, bcp47, entry


async def main() -> None:
    t0 = time.time()
    manifest_data = read_manifest_locked()

    # Load chapter JSONs for all 60 Starter Kurals
    chapter_cache: dict[int, dict[str, Any]] = {}
    jobs: list[tuple[int, str, dict[str, Any], dict[str, Any] | None]] = []

    for knum in STARTER_60:
        ch = (knum - 1) // 10 + 1
        if ch not in chapter_cache:
            ch_path = CHAPTERS_DIR / f"ch_{ch:03d}.json"
            chapter_cache[ch] = json.loads(ch_path.read_text(encoding="utf-8"))
        k_obj = next(k for k in chapter_cache[ch]["kurals"] if k["n"] == knum)
        en_meta = manifest_data.get(str(knum), {}).get("en-US")
        for bcp47 in VOICES:
            loc = k_obj["locales"].get(bcp47)
            existing_entry = manifest_data.get(str(knum), {}).get(bcp47)
            existing_url = (existing_entry or {}).get("url", "")
            if existing_url.endswith("_v2.mp3"):
                k_obj.setdefault("audio", {})[bcp47] = existing_entry
            elif loc:
                jobs.append((knum, bcp47, loc, en_meta))

    print(f"[STARTER60] Total tracks to refresh: {len(jobs)} (60 Kurals x 4 langs)", flush=True)
    sem = asyncio.Semaphore(6)
    tasks = [asyncio.create_task(process_one(sem, k, lang, loc, en_m)) for k, lang, loc, en_m in jobs]

    updates: list[tuple[int, str, dict[str, Any]]] = []
    done = 0
    err = 0
    for coro in asyncio.as_completed(tasks):
        try:
            knum, bcp47, entry = await coro
            updates.append((knum, bcp47, entry))
            done += 1
            if done % 20 == 0 or done == len(jobs):
                update_manifest_locked(updates)
                # Also update in-memory chapter_cache
                for uk, ul, ue in updates:
                    uch = (uk - 1) // 10 + 1
                    uk_obj = next(x for x in chapter_cache[uch]["kurals"] if x["n"] == uk)
                    uk_obj.setdefault("audio", {})[ul] = ue
                updates.clear()
                print(f"  [STARTER60] {done}/{len(jobs)} | err={err} elapsed={time.time()-t0:.0f}s", flush=True)
        except Exception as exc:
            err += 1
            print(f"[ERR STARTER60] {exc}", flush=True)

    if updates:
        update_manifest_locked(updates)
        for uk, ul, ue in updates:
            uch = (uk - 1) // 10 + 1
            uk_obj = next(x for x in chapter_cache[uch]["kurals"] if x["n"] == uk)
            uk_obj.setdefault("audio", {})[ul] = ue

    # Write updated chapter JSONs back
    for ch, doc in chapter_cache.items():
        ch_path = CHAPTERS_DIR / f"ch_{ch:03d}.json"
        ch_path.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(f"[STARTER60 DONE] done={done} err={err} in {time.time()-t0:.0f}s", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
