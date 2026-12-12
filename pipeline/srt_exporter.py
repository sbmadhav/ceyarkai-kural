"""
Export timed `on_screen_captions` from `locales/<bcp47>.json` into standard SubRip (`.srt`) files
at `chapters/chapter_XXX/kural_YYY/captions/<bcp47>.srt`.

Supports:
- Storyboard timestamps (`"0:00–0:03"` -> `00:00:00,000 --> 00:00:03,000`)
- Exact synthesized audio segment re-timing when `audio/<bcp47>.timing.json` is available
- Unicode Right-to-Left Embedding (`U+202B`...`U+202C`) for RTL scripts (`ar-XA`, `ur-IN`, `he-IL`)
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from .models_and_paths import (
    audio_timing_path,
    kural_range_for_chapter,
    locale_json_path,
    locales_by_bcp47,
    locales_dir,
    srt_path,
)

TS_SPLIT_RE = re.compile(r"\s*[–\-]\s*")


def parse_mmss_to_seconds(token: str) -> float:
    parts = token.strip().split(":")
    if len(parts) == 2:
        mins, secs = int(parts[0]), float(parts[1])
        return mins * 60.0 + secs
    if len(parts) == 3:
        hrs, mins, secs = int(parts[0]), int(parts[1]), float(parts[2])
        return hrs * 3600.0 + mins * 60.0 + secs
    raise ValueError(f"Unrecognized timestamp token: '{token}'")


def format_srt_timestamp(seconds: float) -> str:
    ms_total = max(0, int(round(seconds * 1000)))
    hrs = ms_total // 3_600_000
    rem = ms_total % 3_600_000
    mins = rem // 60_000
    rem %= 60_000
    secs = rem // 1000
    ms = rem % 1000
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


def _scale_windows_to_audio_segments(
    raw_windows: list[tuple[float, float]],
    timing_meta: dict[str, Any],
) -> list[tuple[float, float]]:
    """
    Proportionally map storyboard caption windows onto the 3 synthesized Matched-Persona audio segments:
      - Segment 1 (`hook + story`): captions before Kural scene (typically indices 0..3)
      - Segment 2 (`ta-IN Kural recitation`): Kural scene (typically index 4, ~0:24–0:33)
      - Segment 3 (`meaning + closing`): captions after Kural scene (typically indices 5..6)
    """
    n = len(raw_windows)
    if n < 5:
        total_raw = max(0.1, raw_windows[-1][1] - raw_windows[0][0])
        total_aud = float(timing_meta.get("total_duration_sec", total_raw))
        scale = total_aud / total_raw
        return [(s * scale, e * scale) for s, e in raw_windows]

    # Identify Kural scene index (index 4 in standard 7-scene layout, or scene starting near ~24s)
    kural_idx = 4 if n >= 7 else n // 2
    seg1_start, seg1_end = float(timing_meta["seg1_start_sec"]), float(timing_meta["seg1_end_sec"])
    seg2_start, seg2_end = float(timing_meta["seg2_start_sec"]), float(timing_meta["seg2_end_sec"])
    seg3_start, seg3_end = float(timing_meta["seg3_start_sec"]), float(timing_meta["seg3_end_sec"])

    scaled: list[tuple[float, float]] = []

    # Group 1: 0 .. kural_idx - 1
    g1 = raw_windows[:kural_idx]
    g1_span = max(0.1, g1[-1][1] - g1[0][0])
    g1_base = g1[0][0]
    for s, e in g1:
        ns = seg1_start + ((s - g1_base) / g1_span) * (seg1_end - seg1_start)
        ne = seg1_start + ((e - g1_base) / g1_span) * (seg1_end - seg1_start)
        scaled.append((ns, ne))

    # Group 2: Kural recitation scene
    scaled.append((seg2_start, seg2_end))

    # Group 3: kural_idx + 1 .. end
    g3 = raw_windows[kural_idx + 1 :]
    if g3:
        g3_span = max(0.1, g3[-1][1] - g3[0][0])
        g3_base = g3[0][0]
        for s, e in g3:
            ns = seg3_start + ((s - g3_base) / g3_span) * (seg3_end - seg3_start)
            ne = seg3_start + ((e - g3_base) / g3_span) * (seg3_end - seg3_start)
            scaled.append((ns, ne))

    return scaled


def render_srt_content(
    locale_data: dict[str, Any],
    bcp47: str,
    timing_meta: dict[str, Any] | None = None,
) -> str:
    loc_meta = locales_by_bcp47()[bcp47]
    is_rtl = bool(loc_meta.get("rtl", False))
    captions = locale_data.get("on_screen_captions", [])

    raw_windows: list[tuple[float, float]] = []
    texts: list[str] = []
    for item in captions:
        parts = TS_SPLIT_RE.split(str(item["timestamp"]).strip())
        if len(parts) != 2:
            raise ValueError(f"Invalid caption timestamp '{item['timestamp']}'")
        start_s = parse_mmss_to_seconds(parts[0])
        end_s = parse_mmss_to_seconds(parts[1])
        raw_windows.append((start_s, end_s))
        txt = str(item["caption"]).strip()
        if is_rtl:
            txt = f"\u202b{txt}\u202c"
        texts.append(txt)

    windows = (
        _scale_windows_to_audio_segments(raw_windows, timing_meta)
        if timing_meta is not None
        else raw_windows
    )

    blocks: list[str] = []
    for idx, ((s_sec, e_sec), txt) in enumerate(zip(windows, texts), start=1):
        blocks.append(f"{idx}\n{format_srt_timestamp(s_sec)} --> {format_srt_timestamp(e_sec)}\n{txt}")

    return "\n\n".join(blocks) + "\n"


def export_srt_for_locale(
    kural_num: int,
    bcp47: str,
    use_audio_timing: bool = False,
) -> Path:
    lpath = locale_json_path(kural_num, bcp47)
    with lpath.open("r", encoding="utf-8") as f:
        locale_data = json.load(f)

    timing_meta = None
    if use_audio_timing:
        tpath = audio_timing_path(kural_num, bcp47)
        if tpath.exists():
            with tpath.open("r", encoding="utf-8") as f:
                timing_meta = json.load(f)

    srt_text = render_srt_content(locale_data, bcp47, timing_meta=timing_meta)
    out_path = srt_path(kural_num, bcp47)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(srt_text, encoding="utf-8")
    return out_path


def export_srts_for_kural(
    kural_num: int,
    target_locales: list[str] | None = None,
    use_audio_timing: bool = False,
) -> int:
    ldir = locales_dir(kural_num)
    if not ldir.exists():
        return 0
    codes = target_locales if target_locales is not None else sorted(p.stem for p in ldir.glob("*.json"))
    count = 0
    for code in codes:
        if locale_json_path(kural_num, code).exists():
            export_srt_for_locale(kural_num, code, use_audio_timing=use_audio_timing)
            count += 1
    return count


def export_srts_for_chapter(
    chapter_num: int,
    target_locales: list[str] | None = None,
    use_audio_timing: bool = False,
) -> int:
    k_start, k_end = kural_range_for_chapter(chapter_num)
    total = 0
    for knum in range(k_start, k_end + 1):
        total += export_srts_for_kural(
            knum, target_locales=target_locales, use_audio_timing=use_audio_timing
        )
    return total
