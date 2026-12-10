"""
Migrate legacy monolithic `chapters/chapter_XXX/json/kural_YYY.json` packages (with 2-letter language keys)
into modular per-Kural directories:
  - `chapters/chapter_XXX/kural_YYY/base.json`
  - `chapters/chapter_XXX/kural_YYY/locales/<bcp47>.json`
"""

from __future__ import annotations

import json
from typing import Any

from .models_and_paths import (
    CHAPTERS_DIR,
    base_json_path,
    kural_range_for_chapter,
    legacy_to_bcp47,
    locale_json_path,
    locales_by_bcp47,
    normalize_locale_payload,
)

BASE_KEYS = [
    "kural_number",
    "chapter_number",
    "chapter_name_tamil",
    "chapter_name_english",
    "book_name",
    "video_title",
    "target_duration_seconds",
    "target_age_group",
    "core_moral",
    "master_script",
    "visual_and_entertainment_direction",
]


def migrate_chapter(chapter_num: int, overwrite: bool = False) -> dict[str, int]:
    """Migrate a single chapter's `json/kural_YYY.json` files into `kural_YYY/{base.json, locales/*.json}`."""
    ch_dir = CHAPTERS_DIR / f"chapter_{chapter_num:03d}"
    legacy_json_dir = ch_dir / "json"
    stats = {"kurals_migrated": 0, "locales_written": 0, "locales_skipped": 0}

    if not legacy_json_dir.exists():
        return stats

    leg_map = legacy_to_bcp47()
    valid_bcp47 = locales_by_bcp47()
    k_start, k_end = kural_range_for_chapter(chapter_num)

    for knum in range(k_start, k_end + 1):
        legacy_file = legacy_json_dir / f"kural_{knum:03d}.json"
        if not legacy_file.exists():
            continue

        with legacy_file.open("r", encoding="utf-8") as f:
            pkg: dict[str, Any] = json.load(f)

        bpath = base_json_path(knum)
        bpath.parent.mkdir(parents=True, exist_ok=True)
        if overwrite or not bpath.exists():
            base_payload = {k: pkg[k] for k in BASE_KEYS if k in pkg}
            with bpath.open("w", encoding="utf-8") as f:
                json.dump(base_payload, f, ensure_ascii=False, indent=2)

        lang_versions: dict[str, Any] = pkg.get("language_versions", {})
        loc_dir = locale_json_path(knum, "en-US").parent
        loc_dir.mkdir(parents=True, exist_ok=True)

        for raw_code, lv in lang_versions.items():
            bcp47 = leg_map.get(raw_code, raw_code)
            if bcp47 not in valid_bcp47:
                raise ValueError(f"Unknown language code '{raw_code}' in {legacy_file}")

            lpath = locale_json_path(knum, bcp47)
            if lpath.exists() and not overwrite:
                stats["locales_skipped"] += 1
                continue

            normalized = normalize_locale_payload(lv, kural_num=knum, bcp47=bcp47)
            with lpath.open("w", encoding="utf-8") as f:
                json.dump(normalized, f, ensure_ascii=False, indent=2)
            stats["locales_written"] += 1

        stats["kurals_migrated"] += 1

    return stats


def migrate_all_legacy_chapters(overwrite: bool = False) -> dict[int, dict[str, int]]:
    results: dict[int, dict[str, int]] = {}
    if not CHAPTERS_DIR.exists():
        return results
    for ch_path in sorted(CHAPTERS_DIR.glob("chapter_*")):
        if not ch_path.is_dir():
            continue
        try:
            ch_num = int(ch_path.name.split("_")[1])
        except (IndexError, ValueError):
            continue
        if (ch_path / "json").exists():
            results[ch_num] = migrate_chapter(ch_num, overwrite=overwrite)
    return results
