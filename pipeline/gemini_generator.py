"""
Automated Gemini batch generator for scaling `base.json` (Chapters 3–133) and `locales/<bcp47>.json`
across all 48 Google Cloud Chirp 3: HD languages and all 1,330 Kurals.

Uses `google-genai` SDK if installed, or falls back seamlessly to Python's standard-library
`urllib.request` against the Gemini REST API (`GEMINI_API_KEY`). Includes checkpoint/resume,
exponential backoff, and strict `validator.py` verification before committing files to disk.
"""

from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

from .models_and_paths import (
    base_json_path,
    kural_range_for_chapter,
    load_kural_db,
    locale_json_path,
    locales_by_bcp47,
    normalize_locale_payload,
    ordered_bcp47_codes,
)
from .validator import validate_base_data, validate_locale_data


def _call_gemini_json(prompt: str, system_instruction: str, model: str = "gemini-2.5-pro") -> dict[str, Any]:
    api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not api_key:
        raise RuntimeError(
            "Missing GEMINI_API_KEY (or GOOGLE_API_KEY) environment variable required for `tk_pipeline.py generate`."
        )

    # Try google-genai SDK first if installed
    try:
        from google import genai  # type: ignore
        from google.genai import types  # type: ignore

        client = genai.Client(api_key=api_key)
        resp = client.models.generate_content(
            model=model,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                temperature=0.7,
            ),
        )
        return json.loads(resp.text)
    except ImportError:
        pass

    # Zero-dependency standard library REST client
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    body = {
        "systemInstruction": {"parts": [{"text": system_instruction}]},
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.7,
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        raw = json.loads(resp.read().decode("utf-8"))
    text = raw["candidates"][0]["content"]["parts"][0]["text"]
    return json.loads(text)


def generate_base_for_kural(
    kural_num: int,
    model: str = "gemini-2.5-pro",
    overwrite: bool = False,
    max_retries: int = 3,
) -> bool:
    bpath = base_json_path(kural_num)
    db_entry = load_kural_db()[kural_num]

    if bpath.exists() and not overwrite:
        with bpath.open("r", encoding="utf-8") as f:
            existing = json.load(f)
        if not validate_base_data(existing, db_entry):
            return False

    # Load Kural 1 base.json as gold schema exemplar
    with base_json_path(1).open("r", encoding="utf-8") as f:
        exemplar = json.load(f)

    sys_inst = (
        "You are an award-winning children's educational storyteller, Tamil classical scholar, and "
        "short-form vertical animation director creating 'Thirukkural for Kids' (ages 5–12). "
        "Never use the '$' character anywhere in your JSON output."
    )
    prompt = f"""Create the complete `base.json` master video storyboard package for Kural {kural_num}.

CANONICAL DATABASE ENTRY (DO NOT ALTER TAMIL TEXT):
{json.dumps(db_entry, ensure_ascii=False, indent=2)}

GOLD-STANDARD SCHEMA EXEMPLAR (Kural 1 `base.json`):
{json.dumps(exemplar, ensure_ascii=False, indent=2)}

STRICT REQUIREMENTS:
1. `kural_number` = {kural_num}, `chapter_number` = {db_entry['chapter_number']}.
2. `master_script.kural_narration.tamil_line1` MUST be EXACTLY "{db_entry['line1_tamil']}" and `tamil_line2` MUST be EXACTLY "{db_entry['line2_tamil']}".
3. Target duration between 45 and 52 seconds, with 7 timed scenes (`0:00–0:03`, `0:03–0:11`, `0:11–0:18`, `0:18–0:24`, `0:24–0:33` Golden Scroll Kural recitation, `0:33–0:43`, `0:43–end`).
4. Fresh, delightful kid-friendly character, relatable mini-conflict, and natural moral faithful to V.V.S. Aiyar / G.U. Pope / Mu. Varadarajan.
5. Output ONLY valid JSON matching the exact keys of the exemplar. Zero '$' characters."""

    for attempt in range(1, max_retries + 1):
        try:
            candidate = _call_gemini_json(prompt, sys_inst, model=model)
            errs = validate_base_data(candidate, db_entry)
            if not errs:
                bpath.parent.mkdir(parents=True, exist_ok=True)
                with bpath.open("w", encoding="utf-8") as f:
                    json.dump(candidate, f, ensure_ascii=False, indent=2)
                return True
            prompt += f"\n\nPREVIOUS ATTEMPT FAILED VALIDATION:\n{chr(10).join(errs)}\nFix all issues."
        except Exception as exc:
            if attempt == max_retries:
                raise RuntimeError(f"Failed generating base.json for Kural {kural_num}: {exc}") from exc
            time.sleep(2**attempt)
    return False


def generate_locale_for_kural(
    kural_num: int,
    bcp47: str,
    model: str = "gemini-2.5-pro",
    overwrite: bool = False,
    max_retries: int = 3,
) -> bool:
    db_entry = load_kural_db()[kural_num]
    bpath = base_json_path(kural_num)
    if not bpath.exists():
        generate_base_for_kural(kural_num, model=model, overwrite=False, max_retries=max_retries)

    with bpath.open("r", encoding="utf-8") as f:
        base_data = json.load(f)

    lpath = locale_json_path(kural_num, bcp47)
    if lpath.exists() and not overwrite:
        with lpath.open("r", encoding="utf-8") as f:
            existing = json.load(f)
        if not validate_locale_data(existing, base_data, db_entry, bcp47):
            return False

    loc_meta = locales_by_bcp47()[bcp47]
    en_ref = {}
    en_path = locale_json_path(kural_num, "en-US")
    if en_path.exists():
        with en_path.open("r", encoding="utf-8") as f:
            en_ref = json.load(f)

    expected_couplet = f"{db_entry['line1_tamil']}\n{db_entry['line2_tamil']}"
    scene_timestamps = [sc["timestamp"] for sc in base_data["visual_and_entertainment_direction"]["scenes"]]

    sys_inst = (
        f"You are a native {loc_meta['english_name']} ({loc_meta['native_name']}) children's storybook author "
        "and voice-over director adapting 'Thirukkural for Kids' (ages 5–12) for Google Cloud Chirp 3: HD TTS. "
        "Adapt idiomatically and culturally rather than translating word-for-word, while keeping visual actions "
        "aligned with the 7 storyboard scenes and keeping the Kural's philosophical meaning 100% accurate. "
        "Never output the '$' character."
    )
    script_note = (
        f"MUST be written in authentic {loc_meta['native_name']} script (Unicode range {loc_meta['script_range']})."
        if loc_meta.get("script_range")
        else f"MUST be written in natural, idiomatic {loc_meta['english_name']} ({loc_meta['native_name']})."
    )

    prompt = f"""Produce the localized `{bcp47}.json` video script for Kural {kural_num} in {loc_meta['language_name']}.

MASTER `base.json` STORYBOARD:
{json.dumps(base_data, ensure_ascii=False, indent=2)}

ENGLISH REFERENCE SCRIPT (`en-US.json`):
{json.dumps(en_ref, ensure_ascii=False, indent=2)}

STRICT REQUIREMENTS:
1. {script_note}
2. `kural_recitation.tamil_text` MUST be byte-for-byte identical to:
{json.dumps(expected_couplet, ensure_ascii=False)}
3. `kural_recitation.native_pronunciation_guide` MUST transcribe how a {loc_meta['english_name']} speaker pronounces the Tamil couplet using {loc_meta['native_name']} phonetics.
4. `on_screen_captions` MUST contain EXACTLY {len(scene_timestamps)} items with exact timestamps: {scene_timestamps}.
5. Never use '$' anywhere. Output ONLY valid JSON with keys:
   `cultural_adaptation_note`, `hook_0_to_3s`, `story`, `kural_recitation` (`tamil_text`, `native_pronunciation_guide`), `meaning`, `closing_line`, `on_screen_captions`."""

    for attempt in range(1, max_retries + 1):
        try:
            raw_candidate = _call_gemini_json(prompt, sys_inst, model=model)
            normalized = normalize_locale_payload(raw_candidate, kural_num=kural_num, bcp47=bcp47)
            errs = validate_locale_data(normalized, base_data, db_entry, bcp47)
            if not errs:
                lpath.parent.mkdir(parents=True, exist_ok=True)
                with lpath.open("w", encoding="utf-8") as f:
                    json.dump(normalized, f, ensure_ascii=False, indent=2)
                return True
            prompt += f"\n\nVALIDATION ERRORS ON PREVIOUS ATTEMPT:\n{chr(10).join(errs)}\nFix all errors."
        except Exception as exc:
            if attempt == max_retries:
                raise RuntimeError(f"Failed generating {bcp47} for Kural {kural_num}: {exc}") from exc
            time.sleep(2**attempt)
    return False


def generate_chapter_batch(
    chapter_num: int,
    target_locales: list[str] | None = None,
    model: str = "gemini-2.5-pro",
    workers: int = 4,
    overwrite: bool = False,
) -> dict[str, int]:
    k_start, k_end = kural_range_for_chapter(chapter_num)
    codes = target_locales if target_locales is not None else ordered_bcp47_codes()
    stats = {"bases_generated": 0, "locales_generated": 0, "locales_skipped": 0}

    for knum in range(k_start, k_end + 1):
        if generate_base_for_kural(knum, model=model, overwrite=overwrite):
            stats["bases_generated"] += 1

    tasks = [(knum, code) for knum in range(k_start, k_end + 1) for code in codes]
    with ThreadPoolExecutor(max_workers=max(1, workers)) as pool:
        fut_map = {
            pool.submit(generate_locale_for_kural, knum, code, model, overwrite): (knum, code)
            for knum, code in tasks
        }
        for fut in as_completed(fut_map):
            created = fut.result()
            if created:
                stats["locales_generated"] += 1
            else:
                stats["locales_skipped"] += 1
    return stats
