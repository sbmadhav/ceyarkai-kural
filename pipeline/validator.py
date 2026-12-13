"""
Strict schema, canonical Tamil NFC couplet, Unicode script range, timestamp, and KaTeX-safe (`$`-free)
validator for modular `base.json` and `locales/<bcp47>.json` packages.
"""

from __future__ import annotations

import json
import re
import unicodedata
from typing import Any

from .models_and_paths import (
    base_json_path,
    kural_range_for_chapter,
    load_kural_db,
    locale_json_path,
    locales_by_bcp47,
    locales_dir,
    ordered_bcp47_codes,
)

TIMESTAMP_RE = re.compile(r"^\d{1,2}:\d{2}\s*[–\-]\s*\d{1,2}:\d{2}$")
REPEATED_LATIN_RE = re.compile(r"\b[A-Za-z]*([A-Za-z])\1{2,}[A-Za-z]*\b")
ALL_CAPS_WORD_RE = re.compile(r"\b[A-Z]{3,}\b")
TAMIL_CHAR_RE = re.compile(r"[\u0B80-\u0BFF]")
EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\U00002600-\U000027BF\U0001F1E6-\U0001F1FF]")


def validate_tts_hygiene(locale_data: dict[str, Any], bcp47: str) -> list[str]:
    """
    Check spoken-first TTS hygiene rules:
      1. No 3+ repeated Latin letters (e.g. 'Aaa', 'Oooo', 'Shhh') that TTS spells out ('triple A').
      2. No inline Tamil script inside non-Tamil voice segments.
      3. No ALL-CAPS emphasis words (3+ letters like 'WITHOUT', 'CRASH', 'EVERY') in spoken fields.
      4. No heavy em-dashes ('—') in spoken fields (use natural commas/periods for smooth TTS cadence).
      5. No raw Unicode emojis in spoken fields or on-screen captions.
    """
    issues: list[str] = []
    spoken_fields = ("hook_0_to_3s", "story", "meaning", "closing_line")
    for field in spoken_fields:
        text = str(locale_data.get(field, ""))
        if not text:
            continue
        for m in REPEATED_LATIN_RE.finditer(text):
            issues.append(
                f"[{bcp47}] {field}: repeated letters '{m.group(0)}' can be misread by TTS (e.g. 'triple A')"
            )
        if bcp47 != "ta-IN" and TAMIL_CHAR_RE.search(text):
            issues.append(
                f"[{bcp47}] {field}: contains inline Tamil script inside a non-Tamil TTS segment"
            )
        for m in ALL_CAPS_WORD_RE.finditer(text):
            issues.append(
                f"[{bcp47}] {field}: ALL-CAPS word '{m.group(0)}' can cause unnatural TTS spelling/shouting"
            )
        if "—" in text:
            issues.append(
                f"[{bcp47}] {field}: contains em-dash '—' (use natural commas or periods for smooth TTS)"
            )
        if EMOJI_RE.search(text):
            issues.append(f"[{bcp47}] {field}: contains raw emoji")

    for idx, cap in enumerate(locale_data.get("on_screen_captions", [])):
        txt = str(cap.get("caption", ""))
        if EMOJI_RE.search(txt):
            issues.append(f"[{bcp47}] on_screen_captions[{idx}]: contains raw emoji")

    return issues


def _find_dollar_signs(obj: Any, path: str = "root") -> list[str]:
    """Recursively check that no unescaped '$' characters appear in string values (prevents KaTeX rendering bugs)."""
    hits: list[str] = []
    if isinstance(obj, str):
        if "$" in obj:
            hits.append(f"{path} contains '$' character (disallowed to prevent KaTeX math collisions)")
    elif isinstance(obj, dict):
        for k, v in obj.items():
            hits.extend(_find_dollar_signs(v, f"{path}.{k}"))
    elif isinstance(obj, list):
        for idx, item in enumerate(obj):
            hits.extend(_find_dollar_signs(item, f"{path}[{idx}]"))
    return hits


def has_expected_script(text: str, script_range: list[str] | None) -> bool:
    if not script_range:
        return len(text.strip()) >= 6
    lo, hi = script_range[0], script_range[1]
    return any(lo <= ch <= hi for ch in text)


def validate_base_data(base_data: dict[str, Any], db_entry: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    knum = int(db_entry["kural_number"])
    cnum = int(db_entry["chapter_number"])

    if base_data.get("kural_number") != knum:
        errors.append(f"base.kural_number mismatch: expected {knum}, got {base_data.get('kural_number')}")
    if base_data.get("chapter_number") != cnum:
        errors.append(f"base.chapter_number mismatch: expected {cnum}, got {base_data.get('chapter_number')}")

    dur = base_data.get("target_duration_seconds", 0)
    if not isinstance(dur, (int, float)) or not (30 <= dur <= 60):
        errors.append(f"base.target_duration_seconds={dur} outside 30–60s bounds")

    ms = base_data.get("master_script", {})
    for field in ("hook_0_to_3s", "story", "kid_friendly_meaning", "memorable_closing_line"):
        val = ms.get(field, "")
        if not isinstance(val, str) or len(val.strip()) < 15:
            errors.append(f"base.master_script.{field} missing or <15 chars")

    kn = ms.get("kural_narration", {})
    l1 = unicodedata.normalize("NFC", str(kn.get("tamil_line1", "")).strip())
    l2 = unicodedata.normalize("NFC", str(kn.get("tamil_line2", "")).strip())
    if l1 != db_entry["line1_tamil"] or l2 != db_entry["line2_tamil"]:
        errors.append(
            f"base Tamil Kural mismatch: expected '{db_entry['line1_tamil']} / {db_entry['line2_tamil']}', "
            f"got '{l1} / {l2}'"
        )

    vis = base_data.get("visual_and_entertainment_direction", {})
    scenes = vis.get("scenes", [])
    if not isinstance(scenes, list) or len(scenes) < 5:
        errors.append(f"base.visual_and_entertainment_direction.scenes must have >=5 scenes, got {len(scenes)}")
    elif "0:00" not in str(scenes[0].get("timestamp", "")):
        errors.append("base first scene must start at 0:00 (3-second hook)")

    errors.extend(_find_dollar_signs(base_data, "base"))
    return errors


def validate_locale_data(
    locale_data: dict[str, Any],
    base_data: dict[str, Any],
    db_entry: dict[str, Any],
    bcp47: str,
) -> list[str]:
    errors: list[str] = []
    loc_registry = locales_by_bcp47()
    if bcp47 not in loc_registry:
        return [f"Unknown bcp47 code '{bcp47}' (not in config/chirp3_hd_locales.json)"]

    loc_meta = loc_registry[bcp47]
    script_range = loc_meta.get("script_range")
    knum = int(db_entry["kural_number"])

    if "kural_number" in locale_data and locale_data["kural_number"] != knum:
        errors.append(
            f"[{bcp47}] kural_number mismatch: expected {knum}, got {locale_data.get('kural_number')}"
        )
    if "bcp47" in locale_data and locale_data["bcp47"] != bcp47:
        errors.append(f"[{bcp47}] bcp47 field mismatch: got '{locale_data.get('bcp47')}'")

    min_lengths = {
        "cultural_adaptation_note": 12,
        "hook_0_to_3s": 8,
        "story": 25,
        "meaning": 20,
        "closing_line": 8,
    }
    for field, min_len in min_lengths.items():
        val = locale_data.get(field, "")
        if not isinstance(val, str) or len(val.strip()) < min_len:
            errors.append(f"[{bcp47}] {field} missing or shorter than {min_len} chars")

    for script_field in ("hook_0_to_3s", "story", "meaning", "closing_line"):
        val = str(locale_data.get(script_field, ""))
        if val and not has_expected_script(val, script_range):
            errors.append(
                f"[{bcp47}] {script_field} does not contain expected native script characters ({loc_meta['native_name']})"
            )

    krec = locale_data.get("kural_recitation", {})
    expected_couplet = f"{db_entry['line1_tamil']}\n{db_entry['line2_tamil']}"
    got_couplet = unicodedata.normalize("NFC", str(krec.get("tamil_text", "")).strip())
    if got_couplet != expected_couplet:
        errors.append(f"[{bcp47}] kural_recitation.tamil_text does not match canonical NFC Tamil couplet")

    pron = str(krec.get("native_pronunciation_guide", "")).strip()
    if len(pron) < 6:
        errors.append(f"[{bcp47}] kural_recitation.native_pronunciation_guide missing or too short")

    expected_scene_count = len(base_data.get("visual_and_entertainment_direction", {}).get("scenes", []))
    caps = locale_data.get("on_screen_captions", [])
    if not isinstance(caps, list) or len(caps) < 5:
        errors.append(f"[{bcp47}] on_screen_captions must have >=5 entries, got {len(caps) if isinstance(caps, list) else 0}")
    else:
        if expected_scene_count and len(caps) != expected_scene_count:
            errors.append(
                f"[{bcp47}] on_screen_captions count ({len(caps)}) != base scene count ({expected_scene_count})"
            )
        native_cap_count = 0
        for idx, cap_item in enumerate(caps):
            ts = str(cap_item.get("timestamp", "")).strip()
            txt = str(cap_item.get("caption", "")).strip()
            if not TIMESTAMP_RE.match(ts):
                errors.append(f"[{bcp47}] on_screen_captions[{idx}].timestamp invalid format: '{ts}'")
            if len(txt) < 3:
                errors.append(f"[{bcp47}] on_screen_captions[{idx}].caption empty or too short")
            if has_expected_script(txt, script_range):
                native_cap_count += 1
        # Scene 5 caption may be primarily Tamil text, so require at least (len(caps) - 2) captions in native script
        if script_range and native_cap_count < max(3, len(caps) - 2):
            errors.append(
                f"[{bcp47}] on_screen_captions has too few native-script captions ({native_cap_count}/{len(caps)})"
            )

    errors.extend(_find_dollar_signs(locale_data, f"locale[{bcp47}]"))
    return errors


def validate_kural_on_disk(
    kural_num: int,
    target_locales: list[str] | None = None,
    require_all_48: bool = False,
) -> tuple[list[str], int]:
    """
    Validate `base.json` and target (or existing / all 48) `locales/<bcp47>.json` for a single Kural.
    Returns `(errors, validated_locale_count)`.
    """
    db_entry = load_kural_db()[kural_num]
    bpath = base_json_path(kural_num)
    if not bpath.exists():
        return [f"Kural {kural_num}: missing {bpath}"], 0

    try:
        with bpath.open("r", encoding="utf-8") as f:
            base_data = json.load(f)
    except Exception as exc:
        return [f"Kural {kural_num}: invalid JSON in {bpath}: {exc}"], 0

    errors = validate_base_data(base_data, db_entry)

    if target_locales is not None:
        codes_to_check = target_locales
    elif require_all_48:
        codes_to_check = ordered_bcp47_codes()
    else:
        ldir = locales_dir(kural_num)
        codes_to_check = sorted(p.stem for p in ldir.glob("*.json")) if ldir.exists() else []
        if not codes_to_check:
            errors.append(f"Kural {kural_num}: zero locale JSON files found in {ldir}")

    valid_count = 0
    for code in codes_to_check:
        lpath = locale_json_path(kural_num, code)
        if not lpath.exists():
            errors.append(f"Kural {kural_num}: missing locale file {lpath}")
            continue
        try:
            with lpath.open("r", encoding="utf-8") as f:
                loc_data = json.load(f)
        except Exception as exc:
            errors.append(f"Kural {kural_num} [{code}]: invalid JSON in {lpath}: {exc}")
            continue

        loc_errs = validate_locale_data(loc_data, base_data, db_entry, code)
        if loc_errs:
            errors.extend(f"Kural {kural_num} {e}" for e in loc_errs)
        else:
            valid_count += 1

    return errors, valid_count


def validate_chapter_on_disk(
    chapter_num: int,
    target_locales: list[str] | None = None,
    require_all_48: bool = False,
) -> tuple[list[str], int]:
    k_start, k_end = kural_range_for_chapter(chapter_num)
    all_errors: list[str] = []
    total_valid_locales = 0
    for knum in range(k_start, k_end + 1):
        errs, count = validate_kural_on_disk(
            knum, target_locales=target_locales, require_all_48=require_all_48
        )
        all_errors.extend(errs)
        total_valid_locales += count
    return all_errors, total_valid_locales
