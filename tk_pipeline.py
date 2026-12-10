#!/usr/bin/env python3
"""
Thirukkural for Kids — 48-Language Chirp 3: HD Production CLI (`tk_pipeline.py`).

Subcommands:
  - status            Inspect 1,330-Kural database & per-chapter 48-language script / SRT / audio progress
  - migrate           Migrate legacy `chapters/chapter_XXX/json/kural_YYY.json` into modular `kural_YYY/` folders
  - validate          Validate `base.json` and `locales/<bcp47>.json` (canonical Tamil NFC, Unicode script range, 0 `$`)
  - export-srt        Export `.srt` subtitle files from `locales/<bcp47>.json` (with RTL embedding & optional audio timing)
  - compile           Compile `chapter_XXX_packages.json`, `CHAPTER_XXX_INDEX.md`, and per-Kural `README.md`
  - generate          Batch-generate `base.json` and/or `locales/<bcp47>.json` via Gemini API (`GEMINI_API_KEY`)
  - synthesize-audio  Synthesize & stitch Matched-Persona Google Cloud `Chirp 3: HD` audio (`<bcp47>` + `ta-IN` Kural)
  - sync-locales      Query Google Cloud TTS `list_voices` to detect any newly launched `Chirp3-HD` locales
"""

from __future__ import annotations

import argparse
import json
import sys

from pipeline.chirp_tts import (
    sync_locales_from_gcp,
    synthesize_chapter_audio,
    synthesize_matched_persona_kural_locale,
)
from pipeline.compiler import compile_chapter
from pipeline.gemini_generator import (
    generate_base_for_kural,
    generate_chapter_batch,
    generate_locale_for_kural,
)
from pipeline.migrate_legacy import migrate_all_legacy_chapters, migrate_chapter
from pipeline.models_and_paths import (
    CHAPTERS_DIR,
    audio_wav_path,
    base_json_path,
    chapter_number_for_kural,
    kural_range_for_chapter,
    load_kural_db,
    load_locale_registry,
    load_verification_report,
    locale_json_path,
    locales_by_bcp47,
    ordered_bcp47_codes,
    srt_path,
)
from pipeline.srt_exporter import export_srts_for_chapter, export_srts_for_kural
from pipeline.validator import validate_chapter_on_disk, validate_kural_on_disk


def _parse_locales_arg(raw: str | None) -> list[str] | None:
    if not raw:
        return None
    valid = locales_by_bcp47()
    codes = [c.strip() for c in raw.split(",") if c.strip()]
    unknown = [c for c in codes if c not in valid]
    if unknown:
        print(f"[ERROR] Unknown BCP-47 locale code(s): {', '.join(unknown)}", file=sys.stderr)
        sys.exit(2)
    return codes


def cmd_status(_args: argparse.Namespace) -> None:
    db = load_kural_db()
    rep = load_verification_report()
    reg = load_locale_registry()
    codes = ordered_bcp47_codes()

    print("==========================================================================")
    print(" Thirukkural for Kids — 48-Language Chirp 3: HD Pipeline Status")
    print("==========================================================================")
    print(f" Canonical Database : {len(db):,} Kurals across 133 Chapters (Status: {rep['status']})")
    print(f" Target TTS Tier    : {reg['model_tier']} ({len(codes)} unique languages)")
    print(f" Default Persona    : {reg['default_voice_persona']} (Matched-Persona + ta-IN Kural stitch)")
    print("--------------------------------------------------------------------------")
    print(f" {'Chapter':<12} | {'Kurals':<10} | {'Base JSON':<10} | {'Locale JSONs':<15} | {'SRT Files':<13} | {'WAV Audio':<12}")
    print("--------------------------------------------------------------------------")

    if CHAPTERS_DIR.exists():
        for ch_path in sorted(CHAPTERS_DIR.glob("chapter_*")):
            if not ch_path.is_dir():
                continue
            try:
                ch_num = int(ch_path.name.split("_")[1])
            except (IndexError, ValueError):
                continue
            ks, ke = kural_range_for_chapter(ch_num)
            bases = sum(1 for k in range(ks, ke + 1) if base_json_path(k).exists())
            locs = sum(1 for k in range(ks, ke + 1) for c in codes if locale_json_path(k, c).exists())
            srts = sum(1 for k in range(ks, ke + 1) for c in codes if srt_path(k, c).exists())
            wavs = sum(1 for k in range(ks, ke + 1) for c in codes if audio_wav_path(k, c).exists())
            target_total = 10 * len(codes)
            print(
                f" Chapter {ch_num:03d}  | {ks:04d}–{ke:04d}  | {bases:>4}/10    | "
                f"{locs:>5}/{target_total:<8} | {srts:>5}/{target_total:<6} | {wavs:>5}/{target_total}"
            )
    print("==========================================================================")


def cmd_migrate(args: argparse.Namespace) -> None:
    if args.chapter:
        res = {args.chapter: migrate_chapter(args.chapter, overwrite=args.overwrite)}
    else:
        res = migrate_all_legacy_chapters(overwrite=args.overwrite)
    for ch_num, stats in sorted(res.items()):
        print(
            f"[MIGRATE] Chapter {ch_num:03d}: {stats['kurals_migrated']} Kurals migrated, "
            f"{stats['locales_written']} locale JSONs written, {stats['locales_skipped']} skipped."
        )


def cmd_validate(args: argparse.Namespace) -> None:
    target_locales = _parse_locales_arg(args.locales)
    if args.kural:
        errs, count = validate_kural_on_disk(
            args.kural, target_locales=target_locales, require_all_48=args.require_all_48
        )
        scope = f"Kural {args.kural:03d}"
    elif args.chapter:
        errs, count = validate_chapter_on_disk(
            args.chapter, target_locales=target_locales, require_all_48=args.require_all_48
        )
        scope = f"Chapter {args.chapter:03d}"
    else:
        print("[ERROR] Provide --chapter C or --kural K", file=sys.stderr)
        sys.exit(2)

    if errs:
        print(f"[FAIL] {scope} validation failed with {len(errs)} error(s) ({count} valid locale files):")
        for e in errs:
            print(f"  - {e}")
        sys.exit(1)
    print(f"[PASS] {scope} passed 100% of schema, NFC Tamil, script-range, and KaTeX checks ({count} locale files verified).")


def cmd_export_srt(args: argparse.Namespace) -> None:
    target_locales = _parse_locales_arg(args.locales)
    if args.kural:
        n = export_srts_for_kural(
            args.kural, target_locales=target_locales, use_audio_timing=args.use_audio_timing
        )
        print(f"[SRT] Exported {n} .srt subtitle file(s) for Kural {args.kural:03d}.")
    elif args.chapter:
        n = export_srts_for_chapter(
            args.chapter, target_locales=target_locales, use_audio_timing=args.use_audio_timing
        )
        print(f"[SRT] Exported {n} .srt subtitle file(s) for Chapter {args.chapter:03d}.")
    else:
        print("[ERROR] Provide --chapter C or --kural K", file=sys.stderr)
        sys.exit(2)


def cmd_compile(args: argparse.Namespace) -> None:
    info = compile_chapter(args.chapter)
    print(
        f"[COMPILE] Chapter {info['chapter_number']:03d}: compiled {info['kurals_compiled']} Kurals, "
        f"{info['locales_compiled']} locale scripts, {info['srts_compiled']} SRTs -> "
        f"{info['bundle_path']} & {info['index_md_path']}"
    )


def cmd_generate(args: argparse.Namespace) -> None:
    target_locales = _parse_locales_arg(args.locales)
    if args.kural:
        generate_base_for_kural(args.kural, model=args.model, overwrite=args.overwrite)
        codes = target_locales if target_locales is not None else ordered_bcp47_codes()
        created = 0
        for code in codes:
            if generate_locale_for_kural(args.kural, code, model=args.model, overwrite=args.overwrite):
                created += 1
        print(f"[GENERATE] Kural {args.kural:03d}: generated {created} new locale script(s).")
        ch_num = chapter_number_for_kural(args.kural)
        export_srts_for_kural(args.kural, target_locales=codes)
        compile_chapter(ch_num)
    elif args.chapter:
        stats = generate_chapter_batch(
            args.chapter,
            target_locales=target_locales,
            model=args.model,
            workers=args.workers,
            overwrite=args.overwrite,
        )
        export_srts_for_chapter(args.chapter, target_locales=target_locales)
        compile_chapter(args.chapter)
        print(
            f"[GENERATE] Chapter {args.chapter:03d}: {stats['bases_generated']} base JSONs, "
            f"{stats['locales_generated']} locale JSONs generated ({stats['locales_skipped']} already valid)."
        )
    else:
        print("[ERROR] Provide --chapter C or --kural K", file=sys.stderr)
        sys.exit(2)


def cmd_synthesize_audio(args: argparse.Namespace) -> None:
    target_locales = _parse_locales_arg(args.locales)
    if args.kural:
        codes = target_locales if target_locales is not None else ordered_bcp47_codes()
        count = 0
        for code in codes:
            if locale_json_path(args.kural, code).exists():
                synthesize_matched_persona_kural_locale(
                    kural_num=args.kural,
                    bcp47=code,
                    persona=args.persona,
                    pause_ms=args.pause_ms,
                    export_mp3=args.mp3,
                    retime_srt=args.retime_srt,
                    overwrite=args.overwrite,
                )
                count += 1
        print(f"[TTS] Synthesized & stitched {count} Matched-Persona audio track(s) for Kural {args.kural:03d}.")
    elif args.chapter:
        count = synthesize_chapter_audio(
            chapter_num=args.chapter,
            target_locales=target_locales,
            persona=args.persona,
            export_mp3=args.mp3,
            retime_srt=args.retime_srt,
            overwrite=args.overwrite,
        )
        print(f"[TTS] Synthesized & stitched {count} Matched-Persona audio track(s) for Chapter {args.chapter:03d}.")
    else:
        print("[ERROR] Provide --chapter C or --kural K", file=sys.stderr)
        sys.exit(2)


def cmd_sync_locales(_args: argparse.Namespace) -> None:
    res = sync_locales_from_gcp()
    print(json.dumps(res, ensure_ascii=False, indent=2))


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Thirukkural for Kids — 48-Language Chirp 3: HD Pipeline")
    sub = p.add_subparsers(dest="command", required=True)

    sub.add_parser("status", help="Show database & chapter localization progress across all 48 languages")

    pm = sub.add_parser("migrate", help="Migrate legacy json/kural_YYY.json files to modular kural_YYY/ layout")
    pm.add_argument("--chapter", type=int, help="Specific chapter to migrate (default: all legacy chapters)")
    pm.add_argument("--overwrite", action="store_true", help="Overwrite existing modular files")

    pv = sub.add_parser("validate", help="Validate modular base.json and locales/<bcp47>.json files")
    pv.add_argument("--chapter", type=int, help="Chapter number (1–133)")
    pv.add_argument("--kural", type=int, help="Single Kural number (1–1330)")
    pv.add_argument("--locales", type=str, help="Comma-separated BCP-47 codes to validate")
    pv.add_argument("--require-all-48", action="store_true", help="Fail unless all 48 Chirp 3: HD locales exist & pass")

    ps = sub.add_parser("export-srt", help="Export SubRip (.srt) subtitle files from locale JSONs")
    ps.add_argument("--chapter", type=int, help="Chapter number (1–133)")
    ps.add_argument("--kural", type=int, help="Single Kural number (1–1330)")
    ps.add_argument("--locales", type=str, help="Comma-separated BCP-47 codes")
    ps.add_argument("--use-audio-timing", action="store_true", help="Snap timestamps to synthesized audio segment timings if present")

    pc = sub.add_parser("compile", help="Compile chapter_XXX_packages.json, CHAPTER_XXX_INDEX.md, and per-Kural READMEs")
    pc.add_argument("--chapter", type=int, required=True, help="Chapter number (1–133)")

    pg = sub.add_parser("generate", help="Generate base.json and/or 48-locale scripts via Gemini API")
    pg.add_argument("--chapter", type=int, help="Chapter number (1–133)")
    pg.add_argument("--kural", type=int, help="Single Kural number (1–1330)")
    pg.add_argument("--locales", type=str, help="Comma-separated BCP-47 codes (default: all 48)")
    pg.add_argument("--model", type=str, default="gemini-2.5-pro", help="Gemini model name")
    pg.add_argument("--workers", type=int, default=4, help="Parallel worker threads")
    pg.add_argument("--overwrite", action="store_true", help="Regenerate even if valid file exists")

    pa = sub.add_parser("synthesize-audio", help="Synthesize & stitch Matched-Persona Google Cloud Chirp 3: HD audio")
    pa.add_argument("--chapter", type=int, help="Chapter number (1–133)")
    pa.add_argument("--kural", type=int, help="Single Kural number (1–1330)")
    pa.add_argument("--locales", type=str, help="Comma-separated BCP-47 codes (default: all existing locales)")
    pa.add_argument("--persona", type=str, default=None, help="Chirp 3: HD voice persona (default: Leda)")
    pa.add_argument("--pause-ms", type=int, default=350, help="Inter-segment silence in milliseconds (default: 350)")
    pa.add_argument("--mp3", action="store_true", help="Also transcode stitched WAV to MP3 via ffmpeg")
    pa.add_argument("--retime-srt", action="store_true", default=True, help="Re-time .srt captions to exact synthesized segment lengths")
    pa.add_argument("--overwrite", action="store_true", help="Re-synthesize even if WAV exists")

    sub.add_parser("sync-locales", help="Query Google Cloud TTS list_voices for newly added Chirp 3: HD locales")

    return p


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()
    dispatch = {
        "status": cmd_status,
        "migrate": cmd_migrate,
        "validate": cmd_validate,
        "export-srt": cmd_export_srt,
        "compile": cmd_compile,
        "generate": cmd_generate,
        "synthesize-audio": cmd_synthesize_audio,
        "sync-locales": cmd_sync_locales,
    }
    dispatch[args.command](args)


if __name__ == "__main__":
    main()
