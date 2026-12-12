#!/usr/bin/env python3
"""
Export the 1,330-Kural corpus, 48-language Chirp 3: HD scripts, Nano Banana infographics,
and synthesized Chirp 3: HD MP3 audio into fast, lazy-loaded static assets for `web/public/`.
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB_PUBLIC = ROOT / "web" / "public"
DATA_OUT = WEB_PUBLIC / "data"
CHAPTERS_OUT = DATA_OUT / "chapters"
AUDIO_OUT = WEB_PUBLIC / "audio"
INFOGRAPHICS_OUT = WEB_PUBLIC / "infographics"


def main() -> None:
    CHAPTERS_OUT.mkdir(parents=True, exist_ok=True)
    AUDIO_OUT.mkdir(parents=True, exist_ok=True)
    INFOGRAPHICS_OUT.mkdir(parents=True, exist_ok=True)

    locales_reg = json.loads((ROOT / "config" / "chirp3_hd_locales.json").read_text(encoding="utf-8"))
    chapters_idx = json.loads((ROOT / "data" / "chapters_133_index.json").read_text(encoding="utf-8"))
    db = {
        int(r["kural_number"]): r
        for r in json.loads((ROOT / "data" / "thirukkural_1330.json").read_text(encoding="utf-8"))
    }

    existing_infographics = {
        int(p.stem.replace("kural_", "")): f"/infographics/{p.name}"
        for p in INFOGRAPHICS_OUT.glob("kural_*.jpg")
        if p.stem.replace("kural_", "").isdigit()
    }
    existing_videos = {
        int(p.stem.replace("kural_", "")): f"/infographics/{p.name}"
        for p in INFOGRAPHICS_OUT.glob("kural_*.mp4")
        if p.stem.replace("kural_", "").isdigit()
    }

    manifest_chapters = []
    audio_index: dict[str, list[str]] = {}

    for ch_meta in chapters_idx:
        ch = int(ch_meta["chapter_number"])
        k_start = (ch - 1) * 10 + 1
        k_end = k_start + 9

        kurals_payload = []
        max_locales = 0
        ch_audio_count = 0

        for k in range(k_start, k_end + 1):
            kdir = ROOT / f"chapters/chapter_{ch:03d}/kural_{k:03d}"
            bpath = kdir / "base.json"
            if not bpath.exists():
                continue
            base = json.loads(bpath.read_text(encoding="utf-8"))

            locales_map = {}
            ldir = kdir / "locales"
            if ldir.exists():
                for lp in sorted(ldir.glob("*.json")):
                    if " 2." in lp.name:
                        continue
                    code = lp.stem
                    d = json.loads(lp.read_text(encoding="utf-8"))
                    locales_map[code] = {
                        "h": d.get("hook_0_to_3s", ""),
                        "s": d.get("story", ""),
                        "m": d.get("meaning", ""),
                        "c": d.get("closing_line", ""),
                        "p": d.get("kural_recitation", {}).get("native_pronunciation_guide", ""),
                        "caps": [
                            [cap.get("timestamp", ""), cap.get("caption", "")]
                            for cap in d.get("on_screen_captions", [])
                        ],
                    }

            max_locales = max(max_locales, len(locales_map))

            # Copy any synthesized MP3s into web/public/audio/
            k_audio: dict[str, dict] = {}
            adir = kdir / "audio"
            if adir.exists():
                for mp3 in sorted(adir.glob("*.mp3")):
                    if mp3.name.startswith("_shared"):
                        continue
                    code = mp3.stem
                    dest = AUDIO_OUT / f"kural_{k:03d}_{code}.mp3"
                    shutil.copy2(mp3, dest)
                    tpath = adir / f"{code}.timing.json"
                    timing = json.loads(tpath.read_text(encoding="utf-8")) if tpath.exists() else {}
                    k_audio[code] = {
                        "url": f"/audio/{dest.name}",
                        "dur": timing.get("total_duration_sec"),
                        "kuralStart": timing.get("seg2_start_sec"),
                        "kuralEnd": timing.get("seg2_end_sec"),
                    }
                    ch_audio_count += 1
                    audio_index.setdefault(str(k), []).append(code)

            vis = base.get("visual_and_entertainment_direction", {})
            pal = [
                str(c).split()[0]
                for c in vis.get("art_style_and_palette", {}).get("color_palette", [])
                if str(c).startswith("#")
            ] or ["#FFD166", "#118AB2", "#EF476F", "#06D6A0", "#FFF8E7"]

            kn = base.get("master_script", {}).get("kural_narration", {})
            kurals_payload.append(
                {
                    "n": k,
                    "t": base.get("video_title", f"Kural {k}"),
                    "dur": base.get("target_duration_seconds", 48),
                    "moral": base.get("core_moral", ""),
                    "l1": kn.get("tamil_line1", db[k]["line1_tamil"]),
                    "l2": kn.get("tamil_line2", db[k]["line2_tamil"]),
                    "syl": kn.get("pronunciation_syllables", db[k].get("transliteration_readable", "")),
                    "pal": pal,
                    "infographic": existing_infographics.get(k),
                    "infographicVideo": existing_videos.get(k),
                    "audio": k_audio,
                    "locales": locales_map,
                }
            )

        (CHAPTERS_OUT / f"ch_{ch:03d}.json").write_text(
            json.dumps(
                {
                    "chapter_number": ch,
                    "chapter_tamil": ch_meta["chapter_tamil"],
                    "chapter_english": ch_meta["chapter_english"],
                    "book_number": ch_meta["book_number"],
                    "book_english": ch_meta["book_english"],
                    "book_tamil": ch_meta["book_tamil"],
                    "kurals": kurals_payload,
                },
                ensure_ascii=False,
            ),
            encoding="utf-8",
        )

        manifest_chapters.append(
            {
                "ch": ch,
                "ta": ch_meta["chapter_tamil"],
                "en": ch_meta["chapter_english"],
                "book": ch_meta["book_number"],
                "bookEn": ch_meta["book_english"],
                "bookTa": ch_meta["book_tamil"],
                "kStart": k_start,
                "kEnd": k_end,
                "localesReady": max_locales,
                "audioCount": ch_audio_count,
                "hasInfographic": any(k in existing_infographics for k in range(k_start, k_end + 1)),
            }
        )

    manifest = {
        "appTitle": "Thirukkural for kids of all ages",
        "totalKurals": 1330,
        "totalChapters": len(manifest_chapters),
        "flagshipKurals": sorted(existing_infographics.keys()),
        "audioKurals": audio_index,
        "locales": [
            {
                "code": loc["bcp47"],
                "en": loc["english_name"],
                "nat": loc["native_name"],
                "rtl": bool(loc.get("rtl")),
                "region": loc["region_group"],
            }
            for loc in locales_reg["locales"]
        ],
        "chapters": manifest_chapters,
    }
    (DATA_OUT / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False), encoding="utf-8"
    )
    print(
        f"[EXPORT] Exported {len(manifest_chapters)} chapters, "
        f"{len(existing_infographics)} infographics, {sum(len(v) for v in audio_index.values())} MP3s -> {DATA_OUT}"
    )


if __name__ == "__main__":
    main()
