#!/usr/bin/env python3
"""
High-speed, quota-safe Google Cloud Translation API v3 batch translator
for all 1,330 Kurals x 48 Chirp 3: HD locales.

- Uses existing `gcloud` ADC token on `sbmadhav-vedic-math` (zero LLM agent tokens).
- Batches ~15 Kurals per HTTP request (~20k chars, safely under the 30k v3 limit).
- Applies strict TTS hygiene sanitization (no emojis, no `$`, no em-dashes, no ALL-CAPS,
  no 3+ repeated Latin chars, no inline Tamil in non-Tamil spoken fields).
- Validates every generated file with `validate_locale_data` + `validate_tts_hygiene`.
- Resumable: skips any locale file that already exists on disk.
- Exports `.srt` subtitles and compiles `chapter_index.json` for every chapter at the end.
"""

from __future__ import annotations

import concurrent.futures
import json
import re
import subprocess
import sys
import threading
import time
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from pipeline.compiler import compile_chapter
from pipeline.models_and_paths import (
    base_json_path,
    kural_range_for_chapter,
    load_kural_db,
    locale_json_path,
    locales_by_bcp47,
    ordered_bcp47_codes,
)
from pipeline.srt_exporter import export_srts_for_chapter
from pipeline.validator import (
    ALL_CAPS_WORD_RE,
    EMOJI_RE,
    TAMIL_CHAR_RE,
    validate_chapter_on_disk,
    validate_locale_data,
    validate_tts_hygiene,
)

import os

def _resolve_gcp_project() -> str:
    proj = os.environ.get("GOOGLE_CLOUD_PROJECT") or os.environ.get("GCLOUD_PROJECT")
    if proj:
        return proj.strip()
    return subprocess.check_output(["gcloud", "config", "get-value", "project"], text=True, timeout=15).strip()

PROJECT_ID = _resolve_gcp_project()
TRANSLATE_URL = f"https://translation.googleapis.com/v3/projects/{PROJECT_ID}/locations/global:translateText"

# Exact Google Cloud Translation v3 targetLanguageCode mapping for all 48 locales
BCP47_TO_GCP_LANG: dict[str, str] = {
    "cmn-CN": "zh-CN",
    "yue-HK": "zh-TW",
    "ar-XA": "ar",
    "he-IL": "he",
    "nb-NO": "no",
    "fil-PH": "tl",
    "pt-BR": "pt",
    "es-US": "es",
}


def gcp_lang_code(bcp47: str) -> str:
    if bcp47 in BCP47_TO_GCP_LANG:
        return BCP47_TO_GCP_LANG[bcp47]
    return bcp47.split("-")[0]


class TokenManager:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._token = ""
        self._fetched_at = 0.0

    def get(self) -> str:
        with self._lock:
            now = time.time()
            if not self._token or (now - self._fetched_at) > 1800:
                self._token = subprocess.check_output(
                    ["gcloud", "auth", "print-access-token"], text=True, timeout=20
                ).strip()
                self._fetched_at = now
            return self._token


TOKEN_MGR = TokenManager()


def translate_batch_gcp(texts: list[str], target_lang: str) -> list[str]:
    if not texts:
        return []
    payload = {
        "contents": texts,
        "mimeType": "text/plain",
        "sourceLanguageCode": "en",
        "targetLanguageCode": target_lang,
    }
    body = json.dumps(payload).encode("utf-8")

    for attempt in range(1, 7):
        token = TOKEN_MGR.get()
        req = urllib.request.Request(
            TRANSLATE_URL,
            data=body,
            headers={
                "Authorization": f"Bearer {token}",
                "x-goog-user-project": PROJECT_ID,
                "Content-Type": "application/json; charset=utf-8",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            return [t.get("translatedText", "") for t in data.get("translations", [])]
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", "ignore")
            if e.code in (429, 500, 502, 503, 504):
                time.sleep(min(20.0, 1.5 * (2 ** (attempt - 1))))
                continue
            raise RuntimeError(f"HTTP {e.code} for target={target_lang}: {err_body[:300]}") from e
        except Exception:
            if attempt < 6:
                time.sleep(min(15.0, 1.5 * attempt))
                continue
            raise
    raise RuntimeError(f"Failed Cloud Translate after retries for target={target_lang}")


def sanitize_spoken(text: str, bcp47: str) -> str:
    if not text:
        return text
    text = EMOJI_RE.sub("", text)
    text = text.replace("\u2014", ", ").replace("$", "")
    if bcp47 != "ta-IN":
        text = TAMIL_CHAR_RE.sub("", text)
    text = re.sub(r"([A-Za-z])\1{2,}", r"\1\1", text)

    def _decap(m: re.Match) -> str:
        w = m.group(0)
        return w.capitalize() if m.start() == 0 else w.lower()

    text = ALL_CAPS_WORD_RE.sub(_decap, text)
    text = re.sub(r"\s{2,}", " ", text).strip()
    return text


def sanitize_caption(text: str) -> str:
    if not text:
        return text
    text = EMOJI_RE.sub("", text).replace("$", "")
    text = re.sub(r"\s{2,}", " ", text).strip()
    return text


def clean_source_for_translation(text: str) -> str:
    """Strip inline Tamil or emojis from English source so Cloud Translate produces pure target script."""
    text = EMOJI_RE.sub("", text)
    text = TAMIL_CHAR_RE.sub("", text)
    text = text.replace("$", "")
    return re.sub(r"\s{2,}", " ", text).strip()


def process_locale_chunk(
    bcp47: str,
    kural_nums: list[int],
    kural_db: dict[int, dict[str, Any]],
    loc_registry: dict[str, dict[str, Any]],
) -> tuple[int, int]:
    meta = loc_registry[bcp47]
    target_lang = gcp_lang_code(bcp47)

    # Load source English & base data for each kural in this chunk
    loaded: list[tuple[int, dict, dict, dict, list[str], list[str]]] = []
    flat_texts: list[str] = []

    for knum in kural_nums:
        bdata = json.loads(base_json_path(knum).read_text(encoding="utf-8"))
        en_data = json.loads(locale_json_path(knum, "en-US").read_text(encoding="utf-8"))
        db_e = kural_db[knum]
        scenes = bdata.get("visual_and_entertainment_direction", {}).get("scenes", [])
        en_caps = en_data.get("on_screen_captions", [])
        # Align captions to base scenes count
        cap_sources: list[str] = []
        cap_timestamps: list[str] = []
        for idx, sc in enumerate(scenes):
            cap_timestamps.append(str(sc.get("timestamp", "")).strip())
            raw_cap = str(en_caps[idx]["caption"]) if idx < len(en_caps) else en_data["closing_line"]
            cap_sources.append(clean_source_for_translation(raw_cap))

        h_src = clean_source_for_translation(en_data["hook_0_to_3s"])
        s_src = clean_source_for_translation(en_data["story"])
        m_src = clean_source_for_translation(en_data["meaning"])
        c_src = clean_source_for_translation(en_data["closing_line"])

        flat_texts.extend([h_src, s_src, m_src, c_src])
        flat_texts.extend(cap_sources)
        loaded.append((knum, bdata, en_data, db_e, cap_timestamps, cap_sources))

    translated = translate_batch_gcp(flat_texts, target_lang)

    written = 0
    failed = 0
    cursor = 0
    for knum, bdata, en_data, db_e, cap_timestamps, cap_sources in loaded:
        h_tr = sanitize_spoken(translated[cursor], bcp47)
        s_tr = sanitize_spoken(translated[cursor + 1], bcp47)
        m_tr = sanitize_spoken(translated[cursor + 2], bcp47)
        c_tr = sanitize_spoken(translated[cursor + 3], bcp47)
        cursor += 4

        # Ensure punchy hooks / closings always satisfy the >=8 char schema minimum
        if len(h_tr) < 8 and s_tr:
            first_clause = re.split(r"[.!?।。！？]", s_tr)[0].strip()
            h_tr = sanitize_spoken(f"{h_tr} {first_clause}".strip(), bcp47)
        if len(c_tr) < 8 and m_tr:
            first_clause = re.split(r"[.!?।。！？]", m_tr)[0].strip()
            c_tr = sanitize_spoken(f"{c_tr} {first_clause}".strip(), bcp47)

        n_caps = len(cap_timestamps)
        raw_cap_trs = translated[cursor : cursor + n_caps]
        cursor += n_caps

        couplet_single = f"{db_e['line1_tamil']} / {db_e['line2_tamil']}"
        couplet_nfc = unicodedata.normalize("NFC", f"{db_e['line1_tamil']}\n{db_e['line2_tamil']}")

        on_screen_captions = []
        for idx, ts in enumerate(cap_timestamps):
            cap_txt = sanitize_caption(raw_cap_trs[idx])
            if len(cap_txt) < 3:
                cap_txt = c_tr[:90] if len(c_tr) >= 3 else couplet_single
            on_screen_captions.append({"timestamp": ts, "caption": cap_txt})

        syl = str(
            bdata.get("master_script", {})
            .get("kural_narration", {})
            .get("pronunciation_syllables", "")
        ).strip()
        if len(syl) < 6:
            syl = str(en_data.get("kural_recitation", {}).get("native_pronunciation_guide", "Akara mudhala")).strip()

        payload = {
            "kural_number": int(knum),
            "bcp47": bcp47,
            "language_name": meta["language_name"],
            "voice_persona": "Aoede",
            "tts_voice_name": f"{bcp47}-Chirp3-HD-Aoede",
            "kural_tts_voice_name": "ta-IN-Chirp3-HD-Aoede",
            "cultural_adaptation_note": f"Spoken-first kid-friendly adaptation in {meta['english_name']} ({meta['native_name']}) for ages 5 to 12.",
            "hook_0_to_3s": h_tr,
            "story": s_tr,
            "kural_recitation": {
                "tamil_text": couplet_nfc,
                "native_pronunciation_guide": sanitize_caption(syl),
            },
            "meaning": m_tr,
            "closing_line": c_tr,
            "on_screen_captions": on_screen_captions,
        }

        errs = validate_locale_data(payload, bdata, db_e, bcp47)
        hyg = validate_tts_hygiene(payload, bcp47)
        if errs or hyg:
            failed += 1
            if failed <= 3:
                print(f"[WARN] Kural {knum} [{bcp47}] failed validation: {(errs + hyg)[:2]}", flush=True)
        else:
            out_path = locale_json_path(knum, bcp47)
            out_path.parent.mkdir(parents=True, exist_ok=True)
            out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            written += 1

    return written, failed


def main() -> None:
    t0 = time.time()
    kural_db = load_kural_db()
    loc_registry = locales_by_bcp47()
    all_codes = ordered_bcp47_codes()

    # Build chunked work queue (12 Kurals per request keeps char count safely ~12k-18k < 30k v3 limit)
    chunk_size = 12
    jobs: list[tuple[str, list[int]]] = []
    for code in all_codes:
        if code in ("en-US", "ta-IN"):
            continue
        missing = [k for k in range(1, 1331) if not locale_json_path(k, code).exists()]
        for i in range(0, len(missing), chunk_size):
            jobs.append((code, missing[i : i + chunk_size]))

    total_files = sum(len(ks) for _, ks in jobs)
    print(f"[GCP-TRANSLATE] Starting {len(jobs)} batch jobs for {total_files} missing locale files...", flush=True)

    done_files = 0
    fail_files = 0
    done_jobs = 0

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        futs = {
            pool.submit(process_locale_chunk, code, ks, kural_db, loc_registry): (code, ks)
            for code, ks in jobs
        }
        for fut in concurrent.futures.as_completed(futs):
            code, ks = futs[fut]
            done_jobs += 1
            try:
                w, f = fut.result()
                done_files += w
                fail_files += f
            except Exception as exc:
                fail_files += len(ks)
                print(f"[ERR] {code} K{ks[0]}..{ks[-1]}: {exc}", flush=True)
            if done_jobs % 100 == 0 or done_jobs == len(jobs):
                elapsed = time.time() - t0
                rate = done_files / max(elapsed, 0.1)
                print(
                    f"[PROGRESS] jobs={done_jobs}/{len(jobs)} written={done_files}/{total_files} "
                    f"failed={fail_files} elapsed={elapsed:.1f}s ({rate:.1f} files/s)",
                    flush=True,
                )

    print(f"[GCP-TRANSLATE] Translation pass complete: written={done_files}, failed={fail_files}", flush=True)

    # Validate, export SRTs, and compile all 133 chapters
    print("[COMPILE] Validating, exporting SRTs, and compiling chapters 1..133...", flush=True)
    ok_chapters = 0
    bad_chapters = []
    for ch in range(1, 134):
        errs, valid_cnt = validate_chapter_on_disk(ch, require_all_48=True)
        export_srts_for_chapter(ch)
        compile_chapter(ch)
        if valid_cnt == 480 and not errs:
            ok_chapters += 1
        else:
            bad_chapters.append((ch, valid_cnt, len(errs)))
        if ch % 25 == 0 or ch == 133:
            print(f"[COMPILE] Checked through Ch {ch:03d}: {ok_chapters}/{ch} chapters at 480/480 valid", flush=True)

    total_time = time.time() - t0
    print(
        f"[DONE] {ok_chapters}/133 chapters at full 480/480 valid locales in {total_time:.1f}s. "
        f"Bad chapters ({len(bad_chapters)}): {bad_chapters[:10]}",
        flush=True,
    )


if __name__ == "__main__":
    main()
