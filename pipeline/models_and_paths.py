"""
Workspace path resolution, 48-language Chirp 3: HD registry loaders, and canonical 1,330-Kural database accessors.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = WORKSPACE_ROOT / "data"
CONFIG_DIR = WORKSPACE_ROOT / "config"
CHAPTERS_DIR = WORKSPACE_ROOT / "chapters"

LOCALE_REGISTRY_PATH = CONFIG_DIR / "chirp3_hd_locales.json"
KURAL_DB_PATH = DATA_DIR / "thirukkural_1330.json"
CHAPTERS_INDEX_PATH = DATA_DIR / "chapters_133_index.json"
VERIFICATION_REPORT_PATH = DATA_DIR / "verification_report.json"


@lru_cache(maxsize=1)
def load_locale_registry() -> dict[str, Any]:
    with LOCALE_REGISTRY_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


@lru_cache(maxsize=1)
def locales_by_bcp47() -> dict[str, dict[str, Any]]:
    reg = load_locale_registry()
    return {entry["bcp47"]: entry for entry in reg["locales"]}


@lru_cache(maxsize=1)
def legacy_to_bcp47() -> dict[str, str]:
    reg = load_locale_registry()
    mapping: dict[str, str] = {}
    for entry in reg["locales"]:
        if entry.get("legacy_code"):
            mapping[entry["legacy_code"]] = entry["bcp47"]
    return mapping


@lru_cache(maxsize=1)
def ordered_bcp47_codes() -> list[str]:
    reg = load_locale_registry()
    return [entry["bcp47"] for entry in reg["locales"]]


@lru_cache(maxsize=1)
def load_kural_db() -> dict[int, dict[str, Any]]:
    with KURAL_DB_PATH.open("r", encoding="utf-8") as f:
        records = json.load(f)
    return {int(r["kural_number"]): r for r in records}


@lru_cache(maxsize=1)
def load_verification_report() -> dict[str, Any]:
    with VERIFICATION_REPORT_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


def chapter_number_for_kural(kural_num: int) -> int:
    if not (1 <= kural_num <= 1330):
        raise ValueError(f"kural_num must be between 1 and 1330, got {kural_num}")
    return (kural_num - 1) // 10 + 1


def kural_range_for_chapter(chapter_num: int) -> tuple[int, int]:
    if not (1 <= chapter_num <= 133):
        raise ValueError(f"chapter_num must be between 1 and 133, got {chapter_num}")
    start = (chapter_num - 1) * 10 + 1
    return start, start + 9


def chapter_dir(chapter_num: int) -> Path:
    return CHAPTERS_DIR / f"chapter_{chapter_num:03d}"


def kural_dir(kural_num: int) -> Path:
    ch_num = chapter_number_for_kural(kural_num)
    return chapter_dir(ch_num) / f"kural_{kural_num:03d}"


def base_json_path(kural_num: int) -> Path:
    return kural_dir(kural_num) / "base.json"


def locales_dir(kural_num: int) -> Path:
    return kural_dir(kural_num) / "locales"


def locale_json_path(kural_num: int, bcp47: str) -> Path:
    return locales_dir(kural_num) / f"{bcp47}.json"


def captions_dir(kural_num: int) -> Path:
    return kural_dir(kural_num) / "captions"


def srt_path(kural_num: int, bcp47: str) -> Path:
    return captions_dir(kural_num) / f"{bcp47}.srt"


def audio_dir(kural_num: int) -> Path:
    return kural_dir(kural_num) / "audio"


def audio_wav_path(kural_num: int, bcp47: str) -> Path:
    return audio_dir(kural_num) / f"{bcp47}.wav"


def audio_mp3_path(kural_num: int, bcp47: str) -> Path:
    return audio_dir(kural_num) / f"{bcp47}.mp3"


def audio_timing_path(kural_num: int, bcp47: str) -> Path:
    return audio_dir(kural_num) / f"{bcp47}.timing.json"


def shared_tamil_audio_path(kural_num: int, persona: str) -> Path:
    return audio_dir(kural_num) / f"_shared_ta-IN_{persona}.wav"


def default_voice_persona() -> str:
    return str(load_locale_registry().get("default_voice_persona", "Leda"))


def format_chirp3_voice_name(bcp47: str, persona: str | None = None) -> str:
    p = persona or default_voice_persona()
    return f"{bcp47}-Chirp3-HD-{p}"


def normalize_locale_payload(
    payload: dict[str, Any],
    kural_num: int,
    bcp47: str,
    persona: str | None = None,
) -> dict[str, Any]:
    """Ensure standardized top-level metadata keys and canonical key order on a locale JSON payload."""
    loc_meta = locales_by_bcp47()[bcp47]
    chosen_persona = payload.get("voice_persona") or persona or default_voice_persona()
    tamil_bcp47 = load_locale_registry().get("tamil_canonical_locale", "ta-IN")

    return {
        "kural_number": kural_num,
        "bcp47": bcp47,
        "language_name": payload.get("language_name") or loc_meta["language_name"],
        "voice_persona": chosen_persona,
        "tts_voice_name": format_chirp3_voice_name(bcp47, chosen_persona),
        "kural_tts_voice_name": format_chirp3_voice_name(tamil_bcp47, chosen_persona),
        "cultural_adaptation_note": payload.get("cultural_adaptation_note", ""),
        "hook_0_to_3s": payload.get("hook_0_to_3s", ""),
        "story": payload.get("story", ""),
        "kural_recitation": {
            "tamil_text": payload.get("kural_recitation", {}).get("tamil_text", ""),
            "native_pronunciation_guide": payload.get("kural_recitation", {}).get(
                "native_pronunciation_guide", ""
            ),
        },
        "meaning": payload.get("meaning", ""),
        "closing_line": payload.get("closing_line", ""),
        "on_screen_captions": payload.get("on_screen_captions", []),
    }
