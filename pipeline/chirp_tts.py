"""
Matched-Persona Google Cloud Text-to-Speech (`Chirp 3: HD Voices`) synthesizer & 3-segment audio stitcher.

Architecture:
  - Segment 1 (`hook_0_to_3s` + `story`): `<bcp47>-Chirp3-HD-<Persona>`
  - Segment 2 (`Tamil Kural couplet`):    `ta-IN-Chirp3-HD-<Persona>` (cached once per Kural + Persona!)
  - Segment 3 (`meaning` + `closing`):    `<bcp47>-Chirp3-HD-<Persona>`

Respects all Chirp 3: HD constraints:
  - Sends plain UTF-8 text (never legacy SSML `<speak>`)
  - Requests 24 kHz 16-bit mono `LINEAR16` WAV for lossless pure-Python `wave` stitching
  - Writes exact segment timing metadata (`audio/<bcp47>.timing.json`), optionally re-times `.srt`,
    and optionally transcodes `.mp3` via `ffmpeg`.
  - Includes `sync_locales_from_gcp()` (`tk_pipeline.py sync-locales`) to query `list_voices` and detect
    any newly added Google Cloud `Chirp3-HD` locales.
"""

from __future__ import annotations

import base64
import io
import json
import os
import shutil
import subprocess
import urllib.request
import wave
from pathlib import Path
from typing import Any

from .models_and_paths import (
    LOCALE_REGISTRY_PATH,
    audio_mp3_path,
    audio_timing_path,
    audio_wav_path,
    default_voice_persona,
    format_chirp3_voice_name,
    kural_range_for_chapter,
    load_kural_db,
    load_locale_registry,
    locale_json_path,
    locales_by_bcp47,
    locales_dir,
    shared_tamil_audio_path,
)
from .srt_exporter import export_srt_for_locale

SAMPLE_RATE_HZ = 24000


def _get_gcloud_access_token() -> str:
    env_tok = os.environ.get("GOOGLE_CLOUD_ACCESS_TOKEN")
    if env_tok:
        return env_tok.strip()
    gcloud_bin = shutil.which("gcloud")
    if not gcloud_bin:
        raise RuntimeError(
            "Neither `google-cloud-texttospeech` with ADC nor `gcloud` CLI / GOOGLE_CLOUD_ACCESS_TOKEN was found. "
            "Authenticate via `gcloud auth application-default login` or set GOOGLE_CLOUD_ACCESS_TOKEN."
        )
    out = subprocess.check_output([gcloud_bin, "auth", "print-access-token"], text=True, timeout=15)
    return out.strip()


def synthesize_chirp3_wav_bytes(text: str, bcp47: str, voice_name: str) -> bytes:
    """Synthesize plain UTF-8 text using Google Cloud TTS Chirp 3: HD into 24 kHz LINEAR16 WAV bytes."""
    clean_text = text.strip()
    if not clean_text:
        raise ValueError(f"Cannot synthesize empty text for {voice_name}")

    # Prefer official SDK if installed
    try:
        from google.cloud import texttospeech  # type: ignore

        client = texttospeech.TextToSpeechClient()
        synthesis_input = texttospeech.SynthesisInput(text=clean_text)
        voice = texttospeech.VoiceSelectionParams(language_code=bcp47, name=voice_name)
        audio_config = texttospeech.AudioConfig(
            audio_encoding=texttospeech.AudioEncoding.LINEAR16,
            sample_rate_hertz=SAMPLE_RATE_HZ,
        )
        response = client.synthesize_speech(
            input=synthesis_input, voice=voice, audio_config=audio_config
        )
        return bytes(response.audio_content)
    except ImportError:
        pass

    # Fallback to REST v1 endpoint
    token = _get_gcloud_access_token()
    project_id = os.environ.get("GOOGLE_CLOUD_PROJECT") or os.environ.get("GCLOUD_PROJECT")
    if not project_id:
        gcloud_bin = shutil.which("gcloud")
        if gcloud_bin:
            try:
                project_id = subprocess.check_output(
                    [gcloud_bin, "config", "get-value", "project"],
                    text=True,
                    timeout=10,
                    stderr=subprocess.DEVNULL,
                ).strip()
            except Exception:
                project_id = None
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json; charset=utf-8",
    }
    if project_id:
        headers["x-goog-user-project"] = project_id

    payload = {
        "input": {"text": clean_text},
        "voice": {"languageCode": bcp47, "name": voice_name},
        "audioConfig": {
            "audioEncoding": "LINEAR16",
            "sampleRateHertz": SAMPLE_RATE_HZ,
        },
    }
    req = urllib.request.Request(
        "https://texttospeech.googleapis.com/v1/text:synthesize",
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return base64.b64decode(data["audioContent"])


def _read_pcm_frames(wav_bytes: bytes) -> tuple[bytes, int, int, int]:
    """Return `(pcm_frames, nchannels, sampwidth, framerate)` from WAV bytes."""
    with wave.open(io.BytesIO(wav_bytes), "rb") as wf:
        return (
            wf.readframes(wf.getnframes()),
            wf.getnchannels(),
            wf.getsampwidth(),
            wf.getframerate(),
        )


HUMAN_TAMIL_OVERRIDES_DIR = Path(__file__).resolve().parent.parent / "audio_overrides" / "tamil_kural"


def _human_tamil_override_path(kural_num: int) -> Path | None:
    """Return a drop-in human Tamil Kural recording (`audio_overrides/tamil_kural/kural_XXX.{wav,mp3,m4a}`) if present."""
    for ext in (".wav", ".mp3", ".m4a", ".flac"):
        candidate = HUMAN_TAMIL_OVERRIDES_DIR / f"kural_{kural_num:03d}{ext}"
        if candidate.exists():
            return candidate
    return None


def _convert_override_to_24k_mono_wav(src_path: Path, dst_wav: Path) -> Path:
    """Normalize a human Tamil Kural recording to 24 kHz 16-bit mono LINEAR16 WAV for lossless stitching."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("`ffmpeg` is required to normalize human Tamil Kural audio overrides.")
    dst_wav.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            ffmpeg_bin,
            "-y",
            "-i",
            str(src_path),
            "-ac",
            "1",
            "-ar",
            str(SAMPLE_RATE_HZ),
            "-sample_fmt",
            "s16",
            str(dst_wav),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return dst_wav


def _build_natural_tamil_recitation_text(kural_num: int, db_entry: dict[str, Any]) -> str:
    """
    Build natural spoken Tamil Kural text without artificial line-break commas
    (e.g., never split 'ஆதி பகவன்' with a comma) and honor any `spoken_tamil_tts`
    override in `locales/ta-IN.json` that rejoins poetic Venpa seer-split words.
    """
    ta_path = locale_json_path(kural_num, "ta-IN")
    if ta_path.exists():
        try:
            with ta_path.open("r", encoding="utf-8") as f:
                ta_data = json.load(f)
            spoken = str(ta_data.get("kural_recitation", {}).get("spoken_tamil_tts", "")).strip()
            if spoken:
                return spoken
        except Exception:
            pass
    # Join line1 and line2 with a single space (not a comma) so cross-line compounds flow naturally
    l1 = str(db_entry["line1_tamil"]).strip()
    l2 = str(db_entry["line2_tamil"]).strip()
    return f"{l1} {l2}"


def ensure_shared_tamil_kural_wav(
    kural_num: int,
    persona: str,
    overwrite: bool = False,
) -> tuple[Path, str]:
    """
    Ensure the canonical Tamil Kural WAV exists.
    Returns `(wav_path, source_label)` where `source_label` is either `"human-override"` or the Chirp3 voice name.
    """
    shared_path = shared_tamil_audio_path(kural_num, persona)

    # First-class human Tamil recitation override takes precedence over AI TTS
    human_src = _human_tamil_override_path(kural_num)
    if human_src is not None:
        human_wav = shared_path.parent / f"kural_{kural_num:03d}_human.wav"
        if not human_wav.exists() or overwrite or human_src.stat().st_mtime > human_wav.stat().st_mtime:
            _convert_override_to_24k_mono_wav(human_src, human_wav)
        return human_wav, f"human-override:{human_src.name}"

    tamil_bcp47 = load_locale_registry().get("tamil_canonical_locale", "ta-IN")
    tamil_voice = format_chirp3_voice_name(tamil_bcp47, persona)
    if shared_path.exists() and not overwrite:
        return shared_path, tamil_voice

    db_entry = load_kural_db()[kural_num]
    recitation_text = _build_natural_tamil_recitation_text(kural_num, db_entry)
    wav_bytes = synthesize_chirp3_wav_bytes(recitation_text, tamil_bcp47, tamil_voice)

    shared_path.parent.mkdir(parents=True, exist_ok=True)
    shared_path.write_bytes(wav_bytes)
    return shared_path, tamil_voice


def synthesize_matched_persona_kural_locale(
    kural_num: int,
    bcp47: str,
    persona: str | None = None,
    pause_ms: int = 350,
    export_mp3: bool = False,
    retime_srt: bool = True,
    overwrite: bool = False,
) -> Path:
    out_wav = audio_wav_path(kural_num, bcp47)
    if out_wav.exists() and not overwrite:
        return out_wav

    lpath = locale_json_path(kural_num, bcp47)
    if not lpath.exists():
        raise FileNotFoundError(f"Missing locale script {lpath}")
    with lpath.open("r", encoding="utf-8") as f:
        loc_data = json.load(f)

    chosen_persona = persona or loc_data.get("voice_persona") or default_voice_persona()
    local_voice = format_chirp3_voice_name(bcp47, chosen_persona)

    seg1_text = f"{loc_data['hook_0_to_3s']} {loc_data['story']}"
    seg3_text = f"{loc_data['meaning']} {loc_data['closing_line']}"

    seg1_wav = synthesize_chirp3_wav_bytes(seg1_text, bcp47, local_voice)
    shared_ta_path, tamil_source_label = ensure_shared_tamil_kural_wav(
        kural_num, chosen_persona, overwrite=overwrite
    )
    seg2_wav = shared_ta_path.read_bytes()
    seg3_wav = synthesize_chirp3_wav_bytes(seg3_text, bcp47, local_voice)

    pcm1, nch, sw, fr = _read_pcm_frames(seg1_wav)
    pcm2, _, _, _ = _read_pcm_frames(seg2_wav)
    pcm3, _, _, _ = _read_pcm_frames(seg3_wav)

    bytes_per_sec = fr * nch * sw
    silence_frames = int(fr * (pause_ms / 1000.0))
    silence_pcm = b"\x00" * (silence_frames * nch * sw)

    dur1 = len(pcm1) / bytes_per_sec
    dur_pause = len(silence_pcm) / bytes_per_sec
    dur2 = len(pcm2) / bytes_per_sec
    dur3 = len(pcm3) / bytes_per_sec

    stitched_pcm = pcm1 + silence_pcm + pcm2 + silence_pcm + pcm3
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(nch)
        wf.setsampwidth(sw)
        wf.setframerate(fr)
        wf.writeframes(stitched_pcm)

    timing_payload = {
        "kural_number": kural_num,
        "bcp47": bcp47,
        "voice_persona": chosen_persona,
        "local_voice": local_voice,
        "tamil_kural_voice": tamil_source_label,
        "sample_rate_hz": fr,
        "pause_ms": pause_ms,
        "seg1_start_sec": 0.0,
        "seg1_end_sec": round(dur1, 3),
        "seg2_start_sec": round(dur1 + dur_pause, 3),
        "seg2_end_sec": round(dur1 + dur_pause + dur2, 3),
        "seg3_start_sec": round(dur1 + dur_pause + dur2 + dur_pause, 3),
        "seg3_end_sec": round(dur1 + dur_pause + dur2 + dur_pause + dur3, 3),
        "total_duration_sec": round(len(stitched_pcm) / bytes_per_sec, 3),
    }
    with audio_timing_path(kural_num, bcp47).open("w", encoding="utf-8") as f:
        json.dump(timing_payload, f, ensure_ascii=False, indent=2)

    if retime_srt:
        export_srt_for_locale(kural_num, bcp47, use_audio_timing=True)

    if export_mp3:
        ffmpeg_bin = shutil.which("ffmpeg")
        if not ffmpeg_bin:
            raise RuntimeError("`--mp3` requested, but `ffmpeg` is not installed on PATH.")
        mp3_out = audio_mp3_path(kural_num, bcp47)
        subprocess.run(
            [ffmpeg_bin, "-y", "-i", str(out_wav), "-codec:a", "libmp3lame", "-qscale:a", "2", str(mp3_out)],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

    return out_wav


def synthesize_chapter_audio(
    chapter_num: int,
    target_locales: list[str] | None = None,
    persona: str | None = None,
    export_mp3: bool = False,
    retime_srt: bool = True,
    overwrite: bool = False,
) -> int:
    k_start, k_end = kural_range_for_chapter(chapter_num)
    count = 0
    for knum in range(k_start, k_end + 1):
        ldir = locales_dir(knum)
        if not ldir.exists():
            continue
        codes = target_locales if target_locales is not None else sorted(p.stem for p in ldir.glob("*.json"))
        for code in codes:
            if locale_json_path(knum, code).exists():
                synthesize_matched_persona_kural_locale(
                    kural_num=knum,
                    bcp47=code,
                    persona=persona,
                    export_mp3=export_mp3,
                    retime_srt=retime_srt,
                    overwrite=overwrite,
                )
                count += 1
    return count


def sync_locales_from_gcp() -> dict[str, Any]:
    """Query Google Cloud TTS `voices` endpoint for `Chirp3-HD` voices and compare with `chirp3_hd_locales.json`."""
    discovered_bcp47: set[str] = set()
    try:
        from google.cloud import texttospeech  # type: ignore

        client = texttospeech.TextToSpeechClient()
        resp = client.list_voices()
        for v in resp.voices:
            if "Chirp3-HD" in v.name:
                for lc in v.language_codes:
                    discovered_bcp47.add(lc)
    except ImportError:
        token = _get_gcloud_access_token()
        req = urllib.request.Request(
            "https://texttospeech.googleapis.com/v1/voices",
            headers={"Authorization": f"Bearer {token}"},
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        for v in payload.get("voices", []):
            if "Chirp3-HD" in v.get("name", ""):
                for lc in v.get("languageCodes", []):
                    discovered_bcp47.add(lc)

    reg = load_locale_registry()
    known = set()
    for entry in reg["locales"]:
        known.add(entry["bcp47"])
        for alt in entry.get("alternate_bcp47", []):
            known.add(alt)

    newly_added = sorted(discovered_bcp47 - known)
    return {
        "registry_path": str(LOCALE_REGISTRY_PATH),
        "total_discovered_chirp3_hd_bcp47": len(discovered_bcp47),
        "known_bcp47_count": len(known),
        "newly_added_bcp47": newly_added,
    }
