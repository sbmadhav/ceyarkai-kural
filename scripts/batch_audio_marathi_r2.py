#!/usr/bin/env python3
"""
$0-cost multi-shard Microsoft Neural Marathi (mr-IN-AarohiNeural) batch TTS synthesizer
& Cloudflare R2 uploader across all 1,330 Kurals.

Stitches the canonical Chirp 3: HD Tamil Kural clip between Marathi hook+story and
Marathi meaning+closing_line, matching the exact format of en-US / ta-IN / Kokoro tracks.

Usage:
  /tmp/marathi-tts-venv/bin/python scripts/batch_audio_marathi_r2.py --kurals 1,11,71 --sync
  /tmp/marathi-tts-venv/bin/python scripts/batch_audio_marathi_r2.py --shard 0/4
  /tmp/marathi-tts-venv/bin/python scripts/batch_audio_marathi_r2.py --sync-only
"""

from __future__ import annotations

import argparse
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
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from pipeline.models_and_paths import locale_json_path
from pipeline.validator import ALL_CAPS_WORD_RE, EMOJI_RE, TAMIL_CHAR_RE

R2_BUCKET = "thirukkural-assets"
R2_ORIGIN = "https://thirukkural-for-kids.sbmadhav.workers.dev"
MANIFEST_OUT = ROOT / "data" / "r2_audio_manifest.json"
MANIFEST_LOCK_FILE = ROOT / "data" / ".r2_audio_manifest.lock"
WEB_DIR = ROOT / "web"
TA_CLIPS_DIR = Path("/tmp/tamil_kural_clips")
TA_CLIPS_DIR.mkdir(parents=True, exist_ok=True)
FFMPEG_BIN = shutil.which("ffmpeg") or "ffmpeg"
FFPROBE_BIN = shutil.which("ffprobe") or "ffprobe"
WRANGLER_BIN = shutil.which("wrangler")

BCP47 = "mr-IN"
VOICE = "mr-IN-AarohiNeural"
RATE = "-4%"


def sanitize_for_tts(text: str) -> str:
    if not text:
        return ""
    text = EMOJI_RE.sub("", text)
    text = text.replace("\u2014", ", ").replace("$", "")
    text = TAMIL_CHAR_RE.sub("", text)
    # Remove empty parens left after stripping Tamil chars, e.g. "(' / A')" or "()"
    text = re.sub(r"\(\s*['\"/\sA-Za-z]*\s*\)", "", text)
    text = re.sub(r"([A-Za-z])\1{2,}", r"\1\1", text)

    def _decap(m: re.Match) -> str:
        w = m.group(0)
        return w.capitalize() if m.start() == 0 else w.lower()

    text = ALL_CAPS_WORD_RE.sub(_decap, text)
    return re.sub(r"\s{2,}", " ", text).strip()


def update_manifest_locked(updates: list[tuple[int, str, dict[str, Any]]]) -> dict[str, dict[str, Any]]:
    MANIFEST_LOCK_FILE.parent.mkdir(parents=True, exist_ok=True)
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


def read_manifest_locked() -> dict[str, dict[str, Any]]:
    if not MANIFEST_OUT.exists():
        return {}
    with MANIFEST_LOCK_FILE.open("w") as lf:
        fcntl.flock(lf, fcntl.LOCK_SH)
        try:
            return json.loads(MANIFEST_OUT.read_text(encoding="utf-8"))
        finally:
            fcntl.flock(lf, fcntl.LOCK_UN)


def get_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            FFPROBE_BIN,
            "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def ensure_tamil_clip(knum: int, en_meta: dict[str, Any] | None) -> Path | None:
    clip_path = TA_CLIPS_DIR / f"kural_{knum:04d}.wav"
    if not clip_path.exists() and en_meta:
        k_start = float(en_meta.get("kuralStart", 0))
        k_end = float(en_meta.get("kuralEnd", 0))
        en_url = f"{R2_ORIGIN}{en_meta['url']}"
        if k_end > k_start:
            tmp_clip = TA_CLIPS_DIR / f".tmp_{knum:04d}_{os.getpid()}.wav"
            for attempt in range(1, 4):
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
                    break
                time.sleep(1.5 * attempt)
    return clip_path if clip_path.exists() else None


async def synth_edge(text: str, out_mp3: Path, voice: str = VOICE, rate: str = RATE) -> None:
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
    raise RuntimeError(f"Empty audio from edge-tts for voice {voice}")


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


async def process_kural(knum: int, manifest_data: dict[str, dict[str, Any]]) -> dict[str, Any]:
    loc = json.loads(locale_json_path(knum, BCP47).read_text(encoding="utf-8"))
    seg1_txt = sanitize_for_tts(f"{loc['hook_0_to_3s']} {loc['story']}")
    seg3_txt = sanitize_for_tts(f"{loc['meaning']} {loc['closing_line']}")

    en_meta = manifest_data.get(str(knum), {}).get("en-US")
    ta_clip = ensure_tamil_clip(knum, en_meta)

    with tempfile.TemporaryDirectory(prefix=f"mr_{knum:04d}_") as td:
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

        # Normalize segments to 24kHz mono WAV and create 0.32s silence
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
            [
                FFMPEG_BIN, "-y",
                "-f", "concat", "-safe", "0", "-i", str(concat_list),
                "-ac", "1", "-ar", "24000", "-b:a", "64k",
                str(out_mp3),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        total_dur = get_duration(out_mp3)

        r2_key = f"audio/kural_{knum:04d}_{BCP47}.mp3"
        upload_to_r2(out_mp3, r2_key)

    return {
        "url": f"/r2/{r2_key}",
        "dur": round(total_dur, 2),
        "kuralStart": round(k_start, 2),
        "kuralEnd": round(k_end, 2),
    }


async def run_async(args: argparse.Namespace) -> None:
    if args.sync_only:
        sync_to_pwa_data(read_manifest_locked())
        print("[SYNC] Synced all 133 chapters & manifest.json from r2_audio_manifest.json", flush=True)
        return

    manifest_data = read_manifest_locked()

    if args.kurals:
        targets = [int(x.strip()) for x in args.kurals.split(",") if x.strip()]
        label = "SAMPLE"
    else:
        s_idx, s_tot = (int(x) for x in args.shard.split("/"))
        targets = [
            k for k in range(1, 1331)
            if (k - 1) % s_tot == s_idx and (args.force or BCP47 not in manifest_data.get(str(k), {}))
        ]
        label = f"S{s_idx}/{s_tot}"

    print(f"[{label} {BCP47}] pending={len(targets)} voice={VOICE}", flush=True)
    t0 = time.time()
    done = 0
    err = 0
    batch_updates: list[tuple[int, str, dict[str, Any]]] = []

    for idx, knum in enumerate(targets, 1):
        try:
            entry = await process_kural(knum, manifest_data)
            batch_updates.append((knum, BCP47, entry))
            done += 1
            if len(batch_updates) >= 5 or idx == len(targets):
                update_manifest_locked(batch_updates)
                batch_updates.clear()
                el = time.time() - t0
                print(
                    f"  [{label} {BCP47}] {idx}/{len(targets)} | done={done} err={err} "
                    f"elapsed={el:.0f}s ({done/max(el,0.1):.2f} k/s)",
                    flush=True,
                )
        except Exception as exc:
            err += 1
            print(f"[ERR {label}] {BCP47} K{knum:04d}: {exc}", flush=True)

    if batch_updates:
        update_manifest_locked(batch_updates)
    if args.sync:
        sync_to_pwa_data(read_manifest_locked())
        print(f"[SYNC] Synced PWA data for {BCP47}", flush=True)
    print(f"[{label} {BCP47} DONE] done={done} err={err} in {time.time() - t0:.0f}s", flush=True)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--shard", default="0/1", help="idx/total, e.g. 0/4")
    ap.add_argument("--kurals", default="", help="comma-separated kural numbers for sample run")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--sync", action="store_true")
    ap.add_argument("--sync-only", action="store_true")
    args = ap.parse_args()
    asyncio.run(run_async(args))


if __name__ == "__main__":
    main()
