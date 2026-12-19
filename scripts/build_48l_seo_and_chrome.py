#!/usr/bin/env python3
"""
Translates:
  1. All UI chrome strings (`web/src/utils/ui-strings-48l.json`) into all 48 languages.
  2. All 133 chapter titles (`web/public/data/chapter-titles-48l.json`) into all 48 languages.
  3. All 1,330 Kural kid titles (`locales[code].t` inside `web/public/data/chapters/ch_*.json`) into all 48 languages.

Uses Google Cloud Translation API v3 with the active gcloud project (zero LLM agent tokens).
"""

from __future__ import annotations

import concurrent.futures
import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from pipeline.models_and_paths import load_locale_registry

def _resolve_gcp_project() -> str:
    proj = os.environ.get("GOOGLE_CLOUD_PROJECT") or os.environ.get("GCLOUD_PROJECT")
    if proj:
        return proj.strip()
    return subprocess.check_output(["gcloud", "config", "get-value", "project"], text=True, timeout=15).strip()

PROJECT_ID = _resolve_gcp_project()
TRANSLATE_URL = f"https://translation.googleapis.com/v3/projects/{PROJECT_ID}/locations/global:translateText"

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
    return BCP47_TO_GCP_LANG.get(bcp47, bcp47.split("-")[0])

class TokenMgr:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._tok = ""
        self._ts = 0.0

    def get(self) -> str:
        with self._lock:
            if not self._tok or time.time() - self._ts > 1800:
                self._tok = subprocess.check_output(["gcloud", "auth", "print-access-token"], text=True, timeout=20).strip()
                self._ts = time.time()
            return self._tok

TOK = TokenMgr()

def translate_texts(texts: list[str], target_lang: str) -> list[str]:
    if not texts:
        return []
    out: list[str] = []
    # Keep each request under 20k chars and 150 items
    batch_size = 120
    for i in range(0, len(texts), batch_size):
        chunk = texts[i : i + batch_size]
        body = json.dumps({
            "contents": chunk,
            "mimeType": "text/plain",
            "sourceLanguageCode": "en",
            "targetLanguageCode": target_lang,
        }).encode("utf-8")
        for attempt in range(1, 7):
            req = urllib.request.Request(
                TRANSLATE_URL,
                data=body,
                headers={
                    "Authorization": f"Bearer {TOK.get()}",
                    "x-goog-user-project": PROJECT_ID,
                    "Content-Type": "application/json; charset=utf-8",
                },
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=45) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                out.extend(t.get("translatedText", "") for t in data.get("translations", []))
                break
            except urllib.error.HTTPError as e:
                if e.code in (429, 500, 502, 503, 504):
                    time.sleep(min(15.0, 1.2 * (2 ** (attempt - 1))))
                    continue
                raise RuntimeError(f"HTTP {e.code} for {target_lang}: {e.read().decode('utf-8', 'ignore')[:200]}") from e
            except Exception:
                if attempt < 6:
                    time.sleep(1.5 * attempt)
                    continue
                raise
    return out

def clean_title(s: str) -> str:
    return re.sub(r"\s{2,}", " ", s.replace("\u2014", ": ").replace("!", "")).strip()

EN_UI = {
    "appName": "Thirukkural for kids of all ages",
    "brandShort": "Thirukkural for kids",
    "modeListen": "Listen",
    "modeRead": "Read",
    "modeMake": "Make",
    "library": "Library",
    "grownUps": "Grown-ups",
    "holdGrownUps": "Hold 2 seconds for grown-ups",
    "kuralsDone": "kurals",
    "begin": "Begin",
    "splashSub": "Two-line Tamil wisdom, told as stories for children in 48 languages.",
    "splashPlinth": "133 chapters, 1,330 kurals: one foot for every chapter on the statue at Kanyakumari.",
    "bookVirtue": "Book of Virtue",
    "bookWealth": "Book of Wealth",
    "bookLove": "Book of Love",
    "chapter": "Chapter",
    "kural": "Kural",
    "story": "Story",
    "meaning": "Meaning",
    "whatItMeans": "What it means",
    "yourTurn": "Your turn",
    "yourTurnPrompt": "Which chapter does this kural belong to?",
    "correctFeedback": "Yes! You matched this kural to its chapter.",
    "wrongFeedback": "Not quite. Look at the chapter title above and try again.",
    "makePoster": "Make a poster",
    "nextKural": "Next: Kural",
    "prevKural": "Previous",
    "tapPartToJump": "Tap a part to jump",
    "slow": "Slow",
    "playStory": "Play the story",
    "pauseStory": "Pause the story",
    "readTogether": "Read this one together",
    "readTogetherHint": "Narration is not recorded for this kural in this language yet. Read the story aloud together below.",
    "hearThisWord": "Hear this word",
    "lineOne": "Line one",
    "lineTwo": "Line two",
    "autoLoopNote": "This story loops gently until you tap next.",
    "storyOf": "Story",
    "storiesWithPictures": "Stories with pictures",
    "allBooks": "All 133",
    "searchPlaceholder": "Search a chapter name or number",
    "noChaptersMatch": "No chapters match. Try a number from 1 to 133.",
    "hasPicture": "Has picture",
    "hasNarration": "Has narration",
    "chooseLanguage": "Choose a language",
    "close": "Close",
    "shareLink": "Share link",
    "copyLink": "Copy link",
    "copied": "Link copied",
    "downloadPoster": "Download poster",
    "posterSaved": "Poster downloaded",
    "installApp": "Install app",
    "nightTheme": "Bedtime lamp theme",
    "resetProgress": "Reset reading progress",
    "makeHeading": "Make your own kural card",
    "stepThought": "1. Your thought",
    "stepSticker": "2. Pick a sticker",
    "stepFace": "3. Where does your face go?",
    "faceCorner": "In the corner",
    "faceBottom": "Bottom half",
    "recordMyCard": "Record my card",
    "stopRecording": "Stop recording",
    "startOver": "Start over",
    "hideMyFace": "Hide my face",
    "showMyFace": "Show my face",
    "backToCard": "Back to your card",
    "recordingChip": "Recording",
    "previewNote": "What you see is what your card records.",
    "deviceOnlyFooter": "Tap the square to stop. Your card stays on this device.",
    "showGrownUpShare": "Show a grown-up to share",
    "cameraUnavailable": "Camera is off or unavailable. You can still record your card without a camera.",
    "youLive": "You, live",
}

def main() -> None:
    t0 = time.time()
    reg = load_locale_registry()
    all_codes = [e["bcp47"] for e in reg["locales"]]

    # Load manifest & all 133 exported chapters
    manifest_path = ROOT / "web" / "public" / "data" / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    chapter_en_titles = [c["en"] for c in manifest["chapters"]]
    chapter_ta_titles = [c["ta"] for c in manifest["chapters"]]

    ch_files = sorted((ROOT / "web" / "public" / "data" / "chapters").glob("ch_*.json"))
    ch_docs = [json.loads(p.read_text(encoding="utf-8")) for p in ch_files]

    kural_en_titles: list[tuple[int, int, str]] = []  # (ch_idx, k_idx, cleaned_en_title)
    for ci, doc in enumerate(ch_docs):
        for ki, k in enumerate(doc["kurals"]):
            kural_en_titles.append((ci, ki, clean_title(k["t"])))

    ui_keys = list(EN_UI.keys())
    ui_vals = [EN_UI[k] for k in ui_keys]
    raw_kural_titles = [x[2] for x in kural_en_titles]

    ui_by_lang: dict[str, dict[str, str]] = {"en-US": dict(EN_UI)}
    ch_titles_by_lang: dict[str, list[str]] = {
        "en-US": chapter_en_titles,
        "ta-IN": chapter_ta_titles,
    }
    kural_titles_by_lang: dict[str, list[str]] = {"en-US": raw_kural_titles}

    def work_lang(code: str) -> tuple[str, dict[str, str], list[str], list[str]]:
        tgt = gcp_lang_code(code)
        tr_ui_vals = translate_texts(ui_vals, tgt)
        ui_dict = {ui_keys[i]: tr_ui_vals[i].replace("\u2014", ": ") for i in range(len(ui_keys))}
        if code == "ta-IN":
            tr_ch = chapter_ta_titles
        else:
            tr_ch = [s.replace("\u2014", ": ") for s in translate_texts(chapter_en_titles, tgt)]
        tr_kt = [clean_title(s) for s in translate_texts(raw_kural_titles, tgt)]
        return code, ui_dict, tr_ch, tr_kt

    target_codes = [c for c in all_codes if c != "en-US"]
    print(f"[48L-UI+TITLES] Translating UI + 133 chapters + 1330 kural titles across {len(target_codes)} locales...", flush=True)

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        futs = {pool.submit(work_lang, c): c for c in target_codes}
        done = 0
        for fut in concurrent.futures.as_completed(futs):
            code, ui_d, ch_t, kt_t = fut.result()
            ui_by_lang[code] = ui_d
            ch_titles_by_lang[code] = ch_t
            kural_titles_by_lang[code] = kt_t
            done += 1
            if done % 8 == 0 or done == len(target_codes):
                print(f"[48L-UI+TITLES] Completed {done}/{len(target_codes)} locales in {time.time() - t0:.1f}s", flush=True)

    # 1. Write web/src/utils/ui-strings-48l.json
    ui_out = ROOT / "web" / "src" / "utils" / "ui-strings-48l.json"
    ui_out.write_text(json.dumps(ui_by_lang, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # 2. Write web/public/data/chapter-titles-48l.json
    ch_out = ROOT / "web" / "public" / "data" / "chapter-titles-48l.json"
    ch_out.write_text(json.dumps(ch_titles_by_lang, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # 3. Merge localized Kural titles (`t`) into each `ch_XXX.json` locale entry
    for idx, (ci, ki, _) in enumerate(kural_en_titles):
        k_obj = ch_docs[ci]["kurals"][ki]
        for code in all_codes:
            if code in k_obj["locales"]:
                k_obj["locales"][code]["t"] = kural_titles_by_lang[code][idx]

    for p, doc in zip(ch_files, ch_docs):
        p.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(
        f"[DONE] Wrote ui-strings-48l.json ({len(ui_by_lang)} langs), "
        f"chapter-titles-48l.json ({len(ch_titles_by_lang)} langs), "
        f"and injected 48L titles into all {len(ch_files)} chapter JSONs in {time.time() - t0:.1f}s.",
        flush=True,
    )

if __name__ == "__main__":
    main()
