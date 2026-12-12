"""
Compile modular per-Kural folders (`kural_YYY/base.json` + `locales/*.json` + `captions/*.srt`)
into:
  1. `chapters/chapter_XXX/chapter_XXX_packages.json` (machine-readable chapter bundle)
  2. `chapters/chapter_XXX/CHAPTER_XXX_INDEX.md` (clean chapter index with database table, storyboards, and 48-locale matrix)
  3. `chapters/chapter_XXX/kural_YYY/README.md` (per-Kural storyboard & localized script/SRT directory)
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from .models_and_paths import (
    base_json_path,
    chapter_dir,
    kural_dir,
    kural_range_for_chapter,
    load_kural_db,
    load_locale_registry,
    load_verification_report,
    locale_json_path,
    locales_by_bcp47,
    ordered_bcp47_codes,
    srt_path,
)


def _render_kural_readme(
    base_data: dict[str, Any],
    db_entry: dict[str, Any],
    available_locales: dict[str, dict[str, Any]],
) -> str:
    knum = base_data["kural_number"]
    ms = base_data["master_script"]
    kn = ms["kural_narration"]
    vis = base_data["visual_and_entertainment_direction"]
    art = vis["art_style_and_palette"]
    aud = vis["audio_direction"]

    lines: list[str] = [
        f"# Kural {knum:03d} — *{base_data['video_title']}*",
        "",
        f"- **Book / Chapter:** {base_data['book_name']} · Chapter {base_data['chapter_number']}: {base_data['chapter_name_tamil']} (*{base_data['chapter_name_english']}*)",
        f"- **Runtime & Audience:** `{base_data['target_duration_seconds']}s` (9:16 Vertical Short-Form) · Ages `{base_data['target_age_group']}`",
        f"- **Core Moral:** {base_data['core_moral']}",
        f"- **Localized Chirp 3: HD Scripts Ready:** **{len(available_locales)} / 48** languages",
        "",
        "## 1. Master Story & Tamil Kural Couplet",
        "",
        f"- **3-Second Hook (`0:00–0:03`):** \"{ms['hook_0_to_3s']}\"",
        f"- **Story (`0:03–0:24`):** {ms['story']}",
        "",
        "```text",
        kn["tamil_line1"],
        kn["tamil_line2"],
        "```",
        "",
        f"- **Syllable Guide:** `{kn['pronunciation_syllables']}`",
        f"- **ISO 15919:** *{kn['iso_15919']}*",
        f"- **7-Seer Rhythm:** `{' · '.join(db_entry['seer_scansion'])}`",
        f"- **Kid-Friendly Meaning (`0:33–0:43`):** {ms['kid_friendly_meaning']}",
        f"- **Closing Line (`0:43–0:{base_data['target_duration_seconds']}`):** **\"{ms['memorable_closing_line']}\"**",
        "",
        "## 2. Visual & Entertainment Direction (7-Scene Storyboard)",
        "",
        f"- **Art Style:** {art['style']}",
        f"- **Palette:** {', '.join(f'`{c}`' for c in art['color_palette'])}",
        f"- **Character & Set Design:** {art['character_design']}",
        f"- **BGM:** {aud['bgm']}",
        "",
        "| Scene | Timing | Phase | Visual Action | Motion Graphics | Caption (EN) |",
        "| :---: | :--- | :--- | :--- | :--- | :--- |",
    ]
    for sc in vis["scenes"]:
        lines.append(
            f"| **{sc['scene_number']}** | `{sc['timestamp']}` | {sc['phase']} | "
            f"{sc['visual_action']} | {sc['graphics_and_overlays']} | \"{sc['on_screen_caption_en']}\" |"
        )

    lines.extend([
        "",
        "## 3. Localized Chirp 3: HD Scripts & Subtitles",
        "",
        "| # | BCP-47 | Language | TTS Voice (Matched Persona) | Script JSON | SubRip (`.srt`) | Opening Hook Preview |",
        "| :---: | :--- | :--- | :--- | :--- | :--- | :--- |",
    ])

    loc_reg = locales_by_bcp47()
    for idx, code in enumerate(ordered_bcp47_codes(), start=1):
        meta = loc_reg[code]
        if code in available_locales:
            lv = available_locales[code]
            hook_preview = lv["hook_0_to_3s"].replace("|", "\\|")
            has_srt = srt_path(knum, code).exists()
            srt_cell = f"[`{code}.srt`](captions/{code}.srt)" if has_srt else "—"
            lines.append(
                f"| {idx} | `{code}` | {meta['language_name']} | `{lv.get('tts_voice_name', code + '-Chirp3-HD-Leda')}` | "
                f"[`{code}.json`](locales/{code}.json) | {srt_cell} | {hook_preview} |"
            )
        else:
            lines.append(
                f"| {idx} | `{code}` | {meta['language_name']} | `{code}-Chirp3-HD-Leda` | *Pending* | — | — |"
            )

    lines.append("")
    return "\n".join(lines)


def compile_chapter(chapter_num: int) -> dict[str, Any]:
    k_db = load_kural_db()
    report = load_verification_report()
    reg = load_locale_registry()
    all_codes = ordered_bcp47_codes()
    loc_map = locales_by_bcp47()

    k_start, k_end = kural_range_for_chapter(chapter_num)
    cdir = chapter_dir(chapter_num)
    cdir.mkdir(parents=True, exist_ok=True)

    compiled_kurals: list[dict[str, Any]] = []
    total_locales = 0
    total_srts = 0

    for knum in range(k_start, k_end + 1):
        bpath = base_json_path(knum)
        if not bpath.exists():
            continue
        with bpath.open("r", encoding="utf-8") as f:
            base_data = json.load(f)

        avail_locales: dict[str, dict[str, Any]] = {}
        for code in all_codes:
            lpath = locale_json_path(knum, code)
            if lpath.exists():
                with lpath.open("r", encoding="utf-8") as f:
                    avail_locales[code] = json.load(f)
                total_locales += 1
            if srt_path(knum, code).exists():
                total_srts += 1

        k_readme = _render_kural_readme(base_data, k_db[knum], avail_locales)
        (kural_dir(knum) / "README.md").write_text(k_readme, encoding="utf-8")

        merged_pkg = dict(base_data)
        merged_pkg["locales_count"] = len(avail_locales)
        merged_pkg["locales"] = avail_locales
        compiled_kurals.append(merged_pkg)

    bundle_path = cdir / f"chapter_{chapter_num:03d}_packages.json"
    bundle_payload = {
        "chapter_number": chapter_num,
        "kural_range": [k_start, k_end],
        "model_tier": reg["model_tier"],
        "total_target_languages": len(all_codes),
        "total_localized_scripts_compiled": total_locales,
        "total_srt_files_compiled": total_srts,
        "kurals": compiled_kurals,
    }
    with bundle_path.open("w", encoding="utf-8") as f:
        json.dump(bundle_payload, f, ensure_ascii=False, indent=2)

    ch_slice = [k_db[k] for k in range(k_start, k_end + 1)]
    ch_ta = ch_slice[0]["chapter_tamil"]
    ch_en = ch_slice[0]["chapter_english"]

    idx_lines: list[str] = [
        f"# Thirukkural for Kids — Chapter {chapter_num:03d}: {ch_ta} (*{ch_en}*, Kurals {k_start}–{k_end})",
        "",
        f"- **Database Verification:** `{report['status']}` across 5 scholarly witnesses (`data/thirukkural_1330.json`)",
        f"- **Voice Architecture:** Google Cloud Text-to-Speech **`{reg['model_tier']}`** (Matched-Persona `{reg['default_voice_persona']}` + `ta-IN` Kural recitation)",
        f"- **Chapter Localization Coverage:** **`{total_locales} / {10 * len(all_codes)}`** localized scripts · **`{total_srts} / {10 * len(all_codes)}`** `.srt` subtitle files",
        "",
        "## 1. Canonical Chapter Database",
        "",
        "| Kural | Tamil Couplet (`NFC`) | Scholarly Meaning (*V.V.S. Aiyar 1916 / G.U. Pope 1886*) | Modular Folder | Locales Ready |",
        "| :---: | :--- | :--- | :--- | :---: |",
    ]

    pkg_by_knum = {p["kural_number"]: p for p in compiled_kurals}
    for e in ch_slice:
        kn = e["kural_number"]
        ta_br = f"{e['line1_tamil']}<br>{e['line2_tamil']}"
        meaning = f"**Aiyar:** {e['translations_english']['vvs_aiyar_1916']}<br>**Pope:** *{e['translations_english']['gu_pope_1886']}*"
        pkg = pkg_by_knum.get(kn)
        lcount = f"**{pkg['locales_count']} / {len(all_codes)}**" if pkg else "0 / 48"
        idx_lines.append(
            f"| **{kn}** | {ta_br} | {meaning} | [`kural_{kn:03d}/`](kural_{kn:03d}/README.md) | {lcount} |"
        )

    idx_lines.extend([
        "",
        "## 2. Per-Kural Video Storyboards",
        "",
        "| Kural | Video Title | Runtime | 3-Second Hook (`0:00–0:03`) | Memorable Closing Line |",
        "| :---: | :--- | :---: | :--- | :--- |",
    ])
    for p in compiled_kurals:
        kn = p["kural_number"]
        ms = p["master_script"]
        idx_lines.append(
            f"| **[Kural {kn}](kural_{kn:03d}/README.md)** | *{p['video_title']}* | `{p['target_duration_seconds']}s` | "
            f"\"{ms['hook_0_to_3s']}\" | \"{ms['memorable_closing_line']}\" |"
        )

    idx_lines.extend([
        "",
        "## 3. 48-Language Chirp 3: HD Coverage Matrix",
        "",
        "| # | BCP-47 | Language | Region | RTL | Kurals Completed |",
        "| :---: | :--- | :--- | :--- | :---: | :---: |",
    ])
    for i, code in enumerate(all_codes, start=1):
        meta = loc_map[code]
        done_for_code = sum(1 for p in compiled_kurals if code in p["locales"])
        rtl_flag = "Yes" if meta.get("rtl") else "No"
        idx_lines.append(
            f"| {i} | `{code}` | {meta['language_name']} | {meta['region_group']} | {rtl_flag} | **{done_for_code} / {len(compiled_kurals)}** |"
        )

    idx_lines.append("")
    index_md_path = cdir / f"CHAPTER_{chapter_num:03d}_INDEX.md"
    index_md_path.write_text("\n".join(idx_lines), encoding="utf-8")

    return {
        "chapter_number": chapter_num,
        "bundle_path": str(bundle_path),
        "index_md_path": str(index_md_path),
        "kurals_compiled": len(compiled_kurals),
        "locales_compiled": total_locales,
        "srts_compiled": total_srts,
    }
