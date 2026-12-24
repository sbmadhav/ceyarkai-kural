#!/usr/bin/env python3
"""
$0-cost Tamil (ta-IN) Starter 60 overhaul audio synthesizer & R2 uploader.
Uses ta-SG-VenbaNeural (-2% rate) via edge-tts, stitches the canonical Tamil Kural clip
in the middle, uploads to R2 as audio/kural_XXXX_ta-IN_v3.mp3, updates data/r2_audio_manifest.json
(with fcntl.flock), and writes /tmp/ta_v3_audio_entries.json for safe merge into ch_*.json.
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
OVERHAUL_JSON = ROOT / "data" / "starter60_ta_overhaul.json"
ENTRIES_OUT = Path("/tmp/ta_v3_audio_entries.json")
WEB_DIR = ROOT / "web"
TA_CLIPS_DIR = Path("/tmp/tamil_kural_clips_ta")
TA_CLIPS_DIR.mkdir(parents=True, exist_ok=True)
FFMPEG_BIN = shutil.which("ffmpeg") or "ffmpeg"
FFPROBE_BIN = shutil.which("ffprobe") or "ffprobe"
WRANGLER_BIN = shutil.which("wrangler")

VOICE = "ta-SG-VenbaNeural"
RATE = "-2%"
EMOJI_RE = re.compile(r"[\U00010000-\U0010ffff\u2600-\u27bf]", flags=re.UNICODE)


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


def update_manifest_locked(updates: list[tuple[int, dict[str, Any]]]) -> None:
    with MANIFEST_LOCK_FILE.open("w") as lf:
        fcntl.flock(lf, fcntl.LOCK_EX)
        try:
            data = json.loads(MANIFEST_OUT.read_text(encoding="utf-8")) if MANIFEST_OUT.exists() else {}
            for knum, entry in updates:
                data.setdefault(str(knum), {})["ta-IN"] = entry
            tmp = MANIFEST_OUT.with_suffix(".tmp")
            tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            tmp.replace(MANIFEST_OUT)
        finally:
            fcntl.flock(lf, fcntl.LOCK_UN)


def ensure_tamil_clip(knum: int, ref_meta: dict[str, Any] | None) -> Path | None:
    # Reuse existing clip from /tmp/tamil_kural_clips if already cached
    shared_clip = Path(f"/tmp/tamil_kural_clips/kural_{knum:04d}.wav")
    clip_path = TA_CLIPS_DIR / f"kural_{knum:04d}.wav"
    if not clip_path.exists() and shared_clip.exists() and shared_clip.stat().st_size > 1024:
        shutil.copy2(shared_clip, clip_path)
    if not clip_path.exists() and ref_meta:
        k_start = float(ref_meta.get("kuralStart", 0))
        k_end = float(ref_meta.get("kuralEnd", 0))
        url = f"{R2_ORIGIN}{ref_meta['url']}"
        if k_end > k_start:
            tmp_clip = TA_CLIPS_DIR / f".tmp_{knum:04d}_{os.getpid()}.wav"
            res = subprocess.run(
                [
                    FFMPEG_BIN, "-y",
                    "-ss", f"{k_start:.3f}",
                    "-to", f"{k_end:.3f}",
                    "-i", url,
                    "-ac", "1", "-ar", "24000",
                    str(tmp_clip),
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            if res.returncode == 0 and tmp_clip.exists() and tmp_clip.stat().st_size > 1024:
                tmp_clip.replace(clip_path)
    return clip_path if clip_path.exists() else None


async def synth_edge(text: str, out_mp3: Path) -> None:
    for attempt in range(1, 6):
        try:
            comm = edge_tts.Communicate(text, voice=VOICE, rate=RATE)
            await comm.save(str(out_mp3))
            if out_mp3.exists() and out_mp3.stat().st_size > 1024:
                return
        except Exception:
            if attempt == 5:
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
    raise RuntimeError(f"R2 upload failed for {r2_key}: {res.stderr[:200]}")


async def process_one(
    sem: asyncio.Semaphore,
    knum: int,
    loc: dict[str, Any],
    ref_meta: dict[str, Any] | None,
) -> tuple[int, dict[str, Any]]:
    seg1_txt = clean_text(f"{loc.get('h', '')} {loc.get('s', '')}")
    seg3_txt = clean_text(f"{loc.get('ct', '')} {loc.get('m', '')}")

    async with sem:
        ta_clip = await asyncio.to_thread(ensure_tamil_clip, knum, ref_meta)
        with tempfile.TemporaryDirectory(prefix=f"ta_v3_{knum:04d}_") as td:
            td_path = Path(td)
            s1_mp3 = td_path / "s1.mp3"
            s3_mp3 = td_path / "s3.mp3"
            s1_wav = td_path / "s1.wav"
            s3_wav = td_path / "s3.wav"
            sil_wav = td_path / "sil.wav"
            out_mp3 = td_path / "out.mp3"

            await asyncio.gather(
                synth_edge(seg1_txt, s1_mp3),
                synth_edge(seg3_txt, s3_mp3),
            )

            def _stitch_and_upload() -> dict[str, Any]:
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
                    raise RuntimeError(f"Missing canonical Tamil Kural clip for Kural {knum}")

                subprocess.run(
                    [FFMPEG_BIN, "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list), "-ac", "1", "-ar", "24000", "-b:a", "64k", str(out_mp3)],
                    check=True,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                total_dur = get_duration(out_mp3)
                r2_key = f"audio/kural_{knum:04d}_ta-IN_v3.mp3"
                upload_to_r2(out_mp3, r2_key)
                return {
                    "url": f"/r2/{r2_key}",
                    "dur": round(total_dur, 2),
                    "kuralStart": round(k_start, 2),
                    "kuralEnd": round(k_end, 2),
                }

            entry = await asyncio.to_thread(_stitch_and_upload)
            return knum, entry


async def main() -> None:
    t0 = time.time()
    overhaul = json.loads(OVERHAUL_JSON.read_text(encoding="utf-8"))
    manifest = read_manifest_locked()

    results: dict[str, dict[str, Any]] = {}
    if ENTRIES_OUT.exists():
        results = json.loads(ENTRIES_OUT.read_text(encoding="utf-8"))

    jobs = []
    for k_str, loc in overhaul.items():
        knum = int(k_str)
        existing = manifest.get(k_str, {}).get("ta-IN", {})
        if existing.get("url", "").endswith("_v3.mp3"):
            results[k_str] = existing
            continue
        # Prefer en-US or ta-IN manifest entry to extract canonical Kural clip
        ref_meta = manifest.get(k_str, {}).get("en-US") or manifest.get(k_str, {}).get("ta-IN")
        jobs.append((knum, loc, ref_meta))

    print(f"[TA-V3] Total tracks to synthesize & upload: {len(jobs)} (voice={VOICE}, rate={RATE})", flush=True)
    sem = asyncio.Semaphore(5)
    tasks = [asyncio.create_task(process_one(sem, k, loc, ref_m)) for k, loc, ref_m in jobs]

    pending_updates: list[tuple[int, dict[str, Any]]] = []
    done = 0
    err = 0
    for coro in asyncio.as_completed(tasks):
        try:
            knum, entry = await coro
            results[str(knum)] = entry
            pending_updates.append((knum, entry))
            done += 1
            if done % 10 == 0 or done == len(jobs):
                update_manifest_locked(pending_updates)
                ENTRIES_OUT.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
                pending_updates.clear()
                print(f"  [TA-V3] {done}/{len(jobs)} | err={err} | elapsed={time.time()-t0:.0f}s", flush=True)
        except Exception as exc:
            err += 1
            print(f"[ERR TA-V3] {exc}", flush=True)

    if pending_updates:
        update_manifest_locked(pending_updates)
    ENTRIES_OUT.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[TA-V3 DONE] done={done} err={err} total_v3={len(results)} in {time.time()-t0:.0f}s", flush=True)
    if err > 0:
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
