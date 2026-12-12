#!/usr/bin/env python3
"""
Validate per-Kural video production JSON packages for ANY Chapter (1..133) and render:
  1. Individual Kural markdown packages (chapters/chapter_XXX/kural_YYY.md)
  2. Combined Chapter JSON bundle (chapters/chapter_XXX/chapter_XXX_packages.json)
  3. Master Unabridged Chapter Deliverable (chapters/chapter_XXX/CHAPTER_XXX_COMPLETE.md)
  4. Optional Collapsible Deliverable for UI Artifact viewing
"""

import argparse
import json
import sys
import unicodedata
from pathlib import Path

WORKSPACE = Path("/Users/sbmadhav/Documents/codebase/thirukkuralforkids")
DATA_DIR = WORKSPACE / "data"

REQUIRED_LANGS = [
    ("ta", "Tamil (தமிழ் — Original)"),
    ("en", "English"),
    ("zh", "Mandarin Chinese (简体中文)"),
    ("hi", "Hindi (हिन्दी)"),
    ("es", "Spanish (Español)"),
    ("fr", "French (Français)"),
    ("ar", "Arabic (العربية)"),
    ("bn", "Bengali (বাংলা)"),
    ("pt", "Portuguese (Português)"),
    ("ru", "Russian (Русский)"),
    ("ja", "Japanese (日本語)"),
]

SCRIPT_UNICODE_RANGES = {
    "ta": ("\u0b80", "\u0bff"),
    "zh": ("\u4e00", "\u9fff"),
    "hi": ("\u0900", "\u097f"),
    "ar": ("\u0600", "\u06ff"),
    "bn": ("\u0980", "\u09ff"),
    "ru": ("\u0400", "\u04ff"),
    "ja": ("\u3040", "\u30ff"),
}


def has_expected_script(text: str, lang_code: str) -> bool:
    if lang_code not in SCRIPT_UNICODE_RANGES:
        return len(text.strip()) >= 10
    lo, hi = SCRIPT_UNICODE_RANGES[lang_code]
    return any(lo <= ch <= hi for ch in text)


def validate_kural_package(pkg: dict, db_entry: dict) -> list[str]:
    errors: list[str] = []
    knum = db_entry["kural_number"]
    cnum = db_entry["chapter_number"]

    if pkg.get("kural_number") != knum:
        errors.append(f"kural_number mismatch: expected {knum}, got {pkg.get('kural_number')}")
    if pkg.get("chapter_number") != cnum:
        errors.append(f"chapter_number mismatch: expected {cnum}, got {pkg.get('chapter_number')}")

    dur = pkg.get("target_duration_seconds", 0)
    if not (30 <= dur <= 60):
        errors.append(f"target_duration_seconds={dur} outside 30-60s range")

    ms = pkg.get("master_script", {})
    for field in ["hook_0_to_3s", "story", "kid_friendly_meaning", "memorable_closing_line"]:
        if not ms.get(field) or len(ms[field].strip()) < 15:
            errors.append(f"master_script.{field} missing or too short")

    kn = ms.get("kural_narration", {})
    l1 = unicodedata.normalize("NFC", kn.get("tamil_line1", "").strip())
    l2 = unicodedata.normalize("NFC", kn.get("tamil_line2", "").strip())
    if l1 != db_entry["line1_tamil"] or l2 != db_entry["line2_tamil"]:
        errors.append(
            f"Tamil Kural text mismatch!\n  Expected: {db_entry['line1_tamil']} | {db_entry['line2_tamil']}\n  Got:      {l1} | {l2}"
        )

    vis = pkg.get("visual_and_entertainment_direction", {})
    scenes = vis.get("scenes", [])
    if len(scenes) < 5:
        errors.append(f"Expected at least 5 timed scenes, got {len(scenes)}")
    if scenes and "0:00" not in scenes[0].get("timestamp", ""):
        errors.append("First scene must start at 0:00 (3-second hook)")

    langs = pkg.get("language_versions", {})
    for code, label in REQUIRED_LANGS:
        if code not in langs:
            errors.append(f"Missing language version: {code} ({label})")
            continue
        lv = langs[code]
        for f in ["hook_0_to_3s", "story", "meaning", "closing_line", "cultural_adaptation_note"]:
            val = lv.get(f, "")
            if not val or len(val.strip()) < 8:
                errors.append(f"lang[{code}].{f} missing or too short")
        if not has_expected_script(lv.get("story", ""), code):
            errors.append(f"lang[{code}].story does not contain expected native script characters")
        if not has_expected_script(lv.get("meaning", ""), code):
            errors.append(f"lang[{code}].meaning does not contain expected native script characters")

        krec = lv.get("kural_recitation", {})
        expected_full = f"{db_entry['line1_tamil']}\n{db_entry['line2_tamil']}"
        got_full = unicodedata.normalize("NFC", krec.get("tamil_text", "").strip())
        if got_full != expected_full:
            errors.append(f"lang[{code}].kural_recitation.tamil_text does not match canonical Tamil text")
        if not krec.get("native_pronunciation_guide"):
            errors.append(f"lang[{code}].kural_recitation.native_pronunciation_guide missing")

        caps = lv.get("on_screen_captions", [])
        if len(caps) < 5:
            errors.append(f"lang[{code}].on_screen_captions must have at least 5 timed entries, got {len(caps)}")
        elif not any(has_expected_script(c.get("caption", ""), code) for c in caps):
            errors.append(f"lang[{code}].on_screen_captions missing native script text")

    return errors


def render_kural_markdown(pkg: dict, db_entry: dict, collapsible_langs: bool = False) -> str:
    knum = pkg["kural_number"]
    ms = pkg["master_script"]
    kn = ms["kural_narration"]
    vis = pkg["visual_and_entertainment_direction"]
    art = vis["art_style_and_palette"]
    aud = vis["audio_direction"]

    lines = []
    lines.append(f"## Kural {knum} Video Package — *{pkg['video_title']}*")
    lines.append("")
    lines.append(
        f"- **Book / Chapter:** {pkg['book_name']} · Chapter {pkg['chapter_number']}: "
        f"{pkg['chapter_name_tamil']} (*{pkg['chapter_name_english']}*)"
    )
    lines.append(
        f"- **Format & Runtime:** Vertical Short-Form Video (9:16 TikTok / Reels / YouTube Shorts) · "
        f"**{pkg['target_duration_seconds']} seconds** · **Target Ages:** {pkg['target_age_group']}"
    )
    lines.append(f"- **Core Takeaway:** {pkg['core_moral']}")
    lines.append("")

    # 1. STORY
    lines.append("### 1. Story (Opens the Video)")
    lines.append(f"- **3-Second Scroll-Stopping Hook (`0:00–0:03`):** \"{ms['hook_0_to_3s']}\"")
    lines.append(f"- **Kid-Friendly Story (`0:03–0:24`):** {ms['story']}")
    lines.append("")

    # 2. KURAL NARRATION
    lines.append("### 2. Kural Narration (Tamil Recitation & Pronunciation)")
    lines.append("```text")
    lines.append(kn["tamil_line1"])
    lines.append(kn["tamil_line2"])
    lines.append("```")
    lines.append(f"- **Clear Syllable Pronunciation:** `{kn['pronunciation_syllables']}`")
    lines.append(f"- **ISO 15919 Transliteration:** *{kn['iso_15919']}*")
    lines.append(f"- **7-Seer Kural Venba Rhythm:** `{' · '.join(db_entry['seer_scansion'])}`")
    lines.append(f"- **Vocal Delivery & Cadence:** {kn['recitation_cadence_note']}")
    lines.append("")

    # 3. MEANING & CLOSING LINE
    lines.append("### 3. Kid-Friendly Meaning & Closing Line")
    lines.append(f"- **Simple Meaning for Kids (`0:33–0:43`):** {ms['kid_friendly_meaning']}")
    lines.append(
        f"- **Scholarly Anchor (V.V.S. Aiyar, 1916 / G.U. Pope, 1886):** "
        f"*\"{db_entry['translations_english']['vvs_aiyar_1916']}\"* / "
        f"*\"{db_entry['translations_english']['gu_pope_1886']}\"*"
    )
    lines.append(f"- **Memorable Closing Line (`0:43–0:{pkg['target_duration_seconds']}`):** **\"{ms['memorable_closing_line']}\"**")
    lines.append("")

    # 4. VISUAL & ENTERTAINMENT DIRECTION
    lines.append("### 4. Visual & Entertainment Direction")
    lines.append(f"- **Visual Style:** {art['style']}")
    lines.append(f"- **Bright Color Palette:** {', '.join(f'`{c}`' for c in art['color_palette'])}")
    lines.append(f"- **Character & Set Design:** {art['character_design']}")
    lines.append(f"- **Motion Graphics, Overlays & Icons:** {art['motion_graphics_and_icons']}")
    lines.append(f"- **Background Music (BGM):** {aud['bgm']}")
    sfx_str = "; ".join(f"`{s['time']}` {s['cue']}" for s in aud.get("sfx_cues", []))
    lines.append(f"- **Sound Effects (SFX):** {sfx_str}")
    lines.append(f"- **On-Screen Captions Styling:** {vis['caption_styling']}")
    lines.append("")
    lines.append("#### Scene-by-Scene Breakdown")
    lines.append("| Scene | Timing | Phase | Animated Action & Visuals | Motion Graphics / Icons | Audio & SFX | On-Screen Caption (EN) |")
    lines.append("| :--- | :--- | :--- | :--- | :--- | :--- | :--- |")
    for sc in vis["scenes"]:
        lines.append(
            f"| **Scene {sc['scene_number']}** | `{sc['timestamp']}` | **{sc['phase']}** | "
            f"{sc['visual_action']} | {sc['graphics_and_overlays']} | {sc['audio_and_sfx']} | "
            f"\"{sc['on_screen_caption_en']}\" |"
        )
    lines.append("")

    # 5. LANGUAGE VERSIONS (11 LANGUAGES)
    lines.append("### 5. Language Versions (11 Complete Culturally Adapted Scripts)")
    lines.append("")
    for idx, (code, default_label) in enumerate(REQUIRED_LANGS, start=1):
        lv = pkg["language_versions"][code]
        label = lv.get("language_name", default_label)
        rtl_badge = " *(RTL Caption Layout)*" if code == "ar" else ""
        if collapsible_langs:
            open_attr = " open" if code in ("ta", "en") else ""
            lines.append(f"<details{open_attr}>")
            lines.append(f"<summary><b>5.{idx} {label} [{code.upper()}]</b>{rtl_badge} — <i>Click to expand full script & captions</i></summary>")
            lines.append("")
        else:
            lines.append(f"#### 5.{idx} {label} [`{code.upper()}`]{rtl_badge}")
            lines.append("")

        lines.append(f"- **Cultural Adaptation Note:** {lv['cultural_adaptation_note']}")
        lines.append(f"- **Hook (`0:00–0:03`):** \"{lv['hook_0_to_3s']}\"")
        lines.append(f"- **Adapted Kid-Friendly Story (`0:03–0:24`):** {lv['story']}")
        lines.append("- **Tamil Kural Narration (`0:24–0:33`):**")
        for tline in lv["kural_recitation"]["tamil_text"].splitlines():
            lines.append(f"  > **{tline}**")
        lines.append(
            f"  - *Pronunciation Guide ({code.upper()} narrator):* `{lv['kural_recitation']['native_pronunciation_guide']}`"
        )
        lines.append(f"- **Kid-Friendly Meaning (`0:33–0:43`):** {lv['meaning']}")
        lines.append(f"- **Memorable Closing Line (`0:43–0:{pkg['target_duration_seconds']}`):** **\"{lv['closing_line']}\"**")
        lines.append("- **Timed On-Screen Captions:**")
        for cap in lv["on_screen_captions"]:
            lines.append(f"  - `[{cap['timestamp']}]` {cap['caption']}")
        lines.append("")
        if collapsible_langs:
            lines.append("</details>")
            lines.append("")

    lines.append("---")
    lines.append("")
    return "\n".join(lines)


def build_master_header(ch_num: int, ch_db: list[dict], report: dict) -> str:
    ch_ta = ch_db[0]["chapter_tamil"]
    ch_en = ch_db[0]["chapter_english"]
    k_start = ch_db[0]["kural_number"]
    k_end = ch_db[-1]["kural_number"]

    lines = [
        f"# Thirukkural for Kids — Chapter {ch_num}: {ch_ta} (*{ch_en}*, Kurals {k_start}–{k_end})",
        "",
        "## Section 1: Authoritative Sources & Cross-Verification Summary",
        "",
        f"Cross-verified from the master 1,330-Kural database (`data/thirukkural_1330.json`, status `{report['status']}`) across five authoritative witnesses: **Project Madurai (`PM0001`/`PM0153`)**, **Tamil Virtual Academy (`tamilvu.org`)**, **Rev. Dr. G. U. Pope (1886)**, **Dr. V. V. S. Aiyar (1916)**, and the **Thirukkural Critical Digital Corpus (`ashwingopalsamy` CC0 & `tk120404`)**.",
        "",
        "---",
        "",
        f"## Section 2: Structured Kural Database — Chapter {ch_num} (*{ch_ta} / {ch_en}*)",
        "",
        "| `kural_number` | `chapter` | `tamil_text` | `meaning_english` *(V.V.S. Aiyar 1916 / G.U. Pope 1886)* | `source` |",
        "| :---: | :--- | :--- | :--- | :--- |",
    ]
    for e in ch_db:
        ta_html = e["line1_tamil"] + "<br>" + e["line2_tamil"]
        meaning = (
            f"**Aiyar:** {e['translations_english']['vvs_aiyar_1916']}<br>"
            f"**Pope:** *{e['translations_english']['gu_pope_1886']}*"
        )
        src = "Project Madurai (`pm0001`/`pm0153`), TVA, Pope (1886), Aiyar (1916)"
        lines.append(f"| **{e['kural_number']}** | {e['chapter']} | {ta_html} | {meaning} | {src} |")

    lines.extend([
        "",
        "---",
        "",
        f"## Section 3: Per-Kural Video Production Packages — Chapter {ch_num} (Kurals {k_start}–{k_end})",
        "",
        "Each Kural package follows **Story → Kural → Meaning → Visual Notes → 11 Language Versions** (*Tamil, English, Mandarin Chinese, Hindi, Spanish, French, Arabic, Bengali, Portuguese, Russian, and Japanese*).",
        "",
    ])
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--chapter", type=int, default=1, help="Chapter number (1-133)")
    parser.add_argument("--kural", type=int, help="Validate and render a single Kural number")
    parser.add_argument("--all", action="store_true", help="Validate all 10 Kurals in the chapter and build master deliverables")
    parser.add_argument("--artifact-out", type=str, help="Optional path to write collapsible UI artifact markdown")
    args = parser.parse_args()

    with (DATA_DIR / "thirukkural_1330.json").open("r", encoding="utf-8") as f:
        full_db = {e["kural_number"]: e for e in json.load(f)}
    with (DATA_DIR / "verification_report.json").open("r", encoding="utf-8") as f:
        report = json.load(f)

    if args.kural and not args.all:
        ch_num = (args.kural - 1) // 10 + 1
    else:
        ch_num = args.chapter

    k_start = (ch_num - 1) * 10 + 1
    k_end = ch_num * 10
    ch_slice = [full_db[k] for k in range(k_start, k_end + 1)]

    # Ensure chapter database slice exists
    ch_db_path = DATA_DIR / f"chapter_{ch_num:03d}_database.json"
    if not ch_db_path.exists():
        with ch_db_path.open("w", encoding="utf-8") as f:
            json.dump(ch_slice, f, ensure_ascii=False, indent=2)

    ch_dir = WORKSPACE / "chapters" / f"chapter_{ch_num:03d}"
    json_dir = ch_dir / "json"
    ch_dir.mkdir(parents=True, exist_ok=True)
    json_dir.mkdir(parents=True, exist_ok=True)

    targets = [args.kural] if args.kural else (list(range(k_start, k_end + 1)) if args.all else [])
    if not targets:
        print("Specify --kural N or --chapter C --all")
        sys.exit(1)

    all_errors = False
    loaded_pkgs: list[dict] = []

    for knum in targets:
        jpath = json_dir / f"kural_{knum:03d}.json"
        if not jpath.exists():
            print(f"[ERROR] Missing {jpath}")
            all_errors = True
            continue
        with jpath.open("r", encoding="utf-8") as f:
            pkg = json.load(f)

        errs = validate_kural_package(pkg, full_db[knum])
        if errs:
            print(f"[FAIL] Kural {knum} has {len(errs)} validation error(s):")
            for err in errs:
                print(f"  - {err}")
            all_errors = True
        else:
            md_path = ch_dir / f"kural_{knum:03d}.md"
            md_content = render_kural_markdown(pkg, full_db[knum], collapsible_langs=False)
            md_path.write_text(md_content, encoding="utf-8")
            print(f"[OK] Kural {knum} validated -> wrote {md_path.name} ({len(md_content):,} chars)")
            loaded_pkgs.append(pkg)

    if all_errors:
        sys.exit(1)

    if args.all and len(loaded_pkgs) == 10:
        bundle_path = ch_dir / f"chapter_{ch_num:03d}_packages.json"
        with bundle_path.open("w", encoding="utf-8") as f:
            json.dump(loaded_pkgs, f, ensure_ascii=False, indent=2)

        header = build_master_header(ch_num, ch_slice, report)
        full_md = header + "\n" + "\n".join(
            render_kural_markdown(pkg, full_db[pkg["kural_number"]], collapsible_langs=False)
            for pkg in loaded_pkgs
        )
        suffix = "_PILOT" if ch_num == 1 else ""
        master_path = ch_dir / f"CHAPTER_{ch_num:03d}_COMPLETE{suffix}.md"
        master_path.write_text(full_md, encoding="utf-8")
        print(f"[SUCCESS] Wrote master unabridged chapter file: {master_path} ({len(full_md):,} chars)")

        if args.artifact_out:
            art_md = header + "\n" + "\n".join(
                render_kural_markdown(pkg, full_db[pkg["kural_number"]], collapsible_langs=True)
                for pkg in loaded_pkgs
            )
            Path(args.artifact_out).write_text(art_md, encoding="utf-8")
            print(f"[SUCCESS] Wrote collapsible artifact markdown: {args.artifact_out} ({len(art_md):,} chars)")


if __name__ == "__main__":
    main()
