# Thirukkural for Kids — 1,330 Database & 48-Language Chirp 3: HD Video Production System

An authoritative scholarly corpus and automated short-form animated video production pipeline bringing **Thiruvalluvar's *Thirukkural*** (all **1,330 couplets** across **133 chapters** and **3 books**) to children ages **5–12** worldwide across **all 48 unique languages** supported by **Google Cloud Text-to-Speech `Chirp 3: HD Voices`** (`1,330 × 48 = 63,840` localized short-form videos).

---

## 1. Repository Architecture

```text
thirukkuralforkids/
├── config/
│   └── chirp3_hd_locales.json         # Verified 48-language Google Cloud Chirp 3: HD registry (BCP-47, RTL, Unicode bounds)
├── data/
│   ├── thirukkural_1330.json          # Complete cross-verified 1,330-Kural database (SHA-256 & 5 scholarly witnesses)
│   ├── chapters_133_index.json        # Structural hierarchy: 3 Books (Paal) -> Iyal -> 133 Chapters
│   ├── chapter_001_database.json      # Chapter 1 (Kurals 1–10) database slice
│   ├── chapter_002_database.json      # Chapter 2 (Kurals 11–20) database slice
│   └── verification_report.json       # Automated SHA-256 & multi-source collation audit
├── pipeline/
│   ├── models_and_paths.py            # Workspace path resolvers, locale registry & 1,330-Kural DB loaders
│   ├── migrate_legacy.py              # Migrates monolithic packages into modular per-Kural folders
│   ├── validator.py                   # Validates schema, NFC Tamil couplets, Unicode script bounds & KaTeX safety
│   ├── srt_exporter.py                # Exports SubRip (.srt) captions with RTL embedding & audio segment timing
│   ├── gemini_generator.py            # Parallel Gemini API batch generator with checkpoint/resume & validation
│   ├── chirp_tts.py                   # Matched-Persona Google Cloud Chirp 3: HD 3-segment audio stitcher
│   └── compiler.py                    # Compiles chapter_XXX_packages.json, CHAPTER_XXX_INDEX.md & per-Kural READMEs
├── chapters/
│   ├── chapter_001/                   # GOLD BENCHMARK: Chapter 1 — கடவுள் வாழ்த்து (480/480 localized scripts + 480 SRTs)
│   │   ├── CHAPTER_001_INDEX.md       # Chapter summary, database, storyboards & 48-language coverage matrix
│   │   ├── chapter_001_packages.json  # Compiled chapter bundle
│   │   └── kural_001/ ... kural_010/
│   │       ├── base.json              # Master 7-scene storyboard, visual palette, BGM/SFX & canonical Tamil scansion
│   │       ├── README.md              # Per-Kural storyboard & 48-language script/SRT table
│   │       ├── locales/<bcp47>.json   # 48 culturally adapted scripts (10 Indic + 38 Global Chirp 3: HD locales)
│   │       ├── captions/<bcp47>.srt   # 48 timed SubRip subtitle files (with RTL embedding for ar-XA, ur-IN, he-IL)
│   │       └── audio/<bcp47>.wav      # Synthesized Matched-Persona 24 kHz WAV / MP3 tracks (via `synthesize-audio`)
│   └── chapter_002/                   # Chapter 2 — வான்சிறப்பு (The Blessing of Rain, Kurals 11–20)
├── scripts/
│   ├── build_and_verify_database.py   # Compiles & verifies all 1,330 Kurals across primary witnesses
│   └── validate_and_render_chapter.py # Legacy 11-language Markdown renderer
├── tk_pipeline.py                     # Unified CLI entrypoint
└── requirements.txt                   # Optional SDK dependencies (all commands include stdlib REST fallbacks)
```

---

## 2. Authoritative Sources (Part 1 — `COMPLETE_AND_VERIFIED`)

1. **Project Madurai (`PM0001` & `PM0153`)** — Canonical open-access Unicode Tamil text (`pmuni0001.html`) and classical English translation archive (`pmuni0153.html`).
2. **Tamil Virtual Academy (TVA), Government of Tamil Nadu (`tamilvu.org`)** — Official statutory Tamil digital archive confirming *Paal* / *Iyal* / *Adhikaram* taxonomy and classical commentaries.
3. **Rev. Dr. G. U. Pope (1886) & W. H. Drew / John Lazarus (1885)** — *The 'Sacred' Kurral of Tiruvalluva-Nayanar* (Oxford, 1886; Internet Archive scan `tiruvalluvanayan00tiruuoft`).
4. **Dr. V. V. S. Aiyar (1916)** — *The Kural, or The Maxims of Tiruvalluvar* (1916 Bharadwaja Ashrama edition & Standard Ebooks CC0 critical edition).
5. **Thirukkural Critical Digital Corpus (`ashwingopalsamy/thirukkural-tamil-dataset`, CC0-1.0 & `tk120404/thirukkural`)** — Letter-by-letter collation across six digital witnesses and three 19th-century printed scans with SHA-256 checksums, plus Tamil commentaries by Parimelazhagar, Dr. M. Varadarajan, Dr. Solomon Pappaiya, and M. Karunanidhi.

---

## 3. Matched-Persona `Chirp 3: HD` Audio & 48-Language Coverage

Every Kural video (`~48–50s`, 9:16 vertical format for TikTok, Instagram Reels, and YouTube Shorts) uses **Matched-Persona Audio Stitching** so non-Tamil videos preserve **authentic Tamil Kural pronunciation** without changing speaker timbre:

1. **Segment 1 (`0:00–0:24` — Hook + Culturally Adapted Story):** Synthesized with `<bcp47>-Chirp3-HD-<Persona>` (e.g., `te-IN-Chirp3-HD-Leda`, `ja-JP-Chirp3-HD-Leda`, `de-DE-Chirp3-HD-Leda`).
2. **Segment 2 (`0:24–0:33` — Canonical Tamil Kural Recitation):** Synthesized once per `(Kural, Persona)` using `ta-IN-Chirp3-HD-<Persona>` (`ta-IN-Chirp3-HD-Leda`) and losslessly spliced at 24 kHz `LINEAR16` WAV while displaying both the golden *Olai Chuvadi* Tamil scroll and a native-script phonetic guide.
3. **Segment 3 (`0:33–0:48` — Kid-Friendly Meaning + Memorable Closing Line):** Synthesized with `<bcp47>-Chirp3-HD-<Persona>`.

### All 48 Supported Languages (`config/chirp3_hd_locales.json`)
- **Indic (10):** Tamil (`ta-IN`), Hindi (`hi-IN`), Bengali (`bn-IN`), Telugu (`te-IN`), Malayalam (`ml-IN`), Kannada (`kn-IN`), Marathi (`mr-IN`), Gujarati (`gu-IN`), Punjabi (`pa-IN`), Urdu (`ur-IN`, RTL)
- **East & Southeast Asia (8):** Mandarin Chinese (`cmn-CN`), Cantonese (`yue-HK`), Japanese (`ja-JP`), Korean (`ko-KR`), Indonesian (`id-ID`), Vietnamese (`vi-VN`), Thai (`th-TH`), Filipino (`fil-PH`)
- **Middle East & Africa (4):** Arabic (`ar-XA`, RTL), Hebrew (`he-IL`, RTL), Turkish (`tr-TR`), Swahili (`sw-KE`)
- **Americas & Western Europe (7):** English (`en-US`), Spanish (`es-US`), Portuguese (`pt-BR`), French (`fr-FR`), German (`de-DE`), Italian (`it-IT`), Dutch (`nl-NL`)
- **Central, Eastern & Southern Europe (12):** Russian (`ru-RU`), Ukrainian (`uk-UA`), Polish (`pl-PL`), Czech (`cs-CZ`), Slovak (`sk-SK`), Hungarian (`hu-HU`), Romanian (`ro-RO`), Bulgarian (`bg-BG`), Greek (`el-GR`), Croatian (`hr-HR`), Serbian (`sr-RS`), Slovenian (`sl-SI`)
- **Nordic & Baltic (7):** Swedish (`sv-SE`), Danish (`da-DK`), Norwegian Bokmål (`nb-NO`), Finnish (`fi-FI`), Estonian (`et-EE`), Latvian (`lv-LV`), Lithuanian (`lt-LT`)

---

## 4. CLI Usage (`tk_pipeline.py`)

```bash
# 1. Inspect 1,330-Kural database & per-chapter 48-language progress
python3 tk_pipeline.py status

# 2. Validate all 48 Chirp 3: HD locales on Chapter 1 (schema, NFC Tamil, Unicode script range, 0 '$')
python3 tk_pipeline.py validate --chapter 1 --require-all-48

# 3. Export SubRip (.srt) subtitle files (with automatic RTL embedding for ar-XA, ur-IN, he-IL)
python3 tk_pipeline.py export-srt --chapter 1

# 4. Compile chapter roll-up JSON, CHAPTER_XXX_INDEX.md & per-Kural READMEs
python3 tk_pipeline.py compile --chapter 1

# 5. Batch-generate missing locales or new chapters (3–133) via Gemini API
export GEMINI_API_KEY="your-api-key"
python3 tk_pipeline.py generate --chapter 2 --workers 6
python3 tk_pipeline.py generate --chapter 3 --workers 6

# 6. Synthesize Matched-Persona Google Cloud Chirp 3: HD audio (.wav + optional .mp3 & retimed .srt)
gcloud auth application-default login
python3 tk_pipeline.py synthesize-audio --kural 1 --persona Leda --mp3 --retime-srt
python3 tk_pipeline.py synthesize-audio --chapter 1 --persona Leda --retime-srt

# 7. Check Google Cloud TTS for newly released Chirp 3: HD voices
python3 tk_pipeline.py sync-locales
```
