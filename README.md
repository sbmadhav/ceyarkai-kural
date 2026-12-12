<div align="center">

# செயற்கை குறள் · Ceyarkai Kural

### Thirukkural for Kids, told in 48 languages

**All 1,330 couplets of Thiruvalluvar's *Thirukkural*, turned into ~48 second animated stories for children ages 5 to 12, voiced with Google Cloud Chirp 3: HD in every language it supports.**

[![Python](https://img.shields.io/badge/python-3.10%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Kurals](https://img.shields.io/badge/kurals-1%2C330%20verified-DAA520)](data/thirukkural_1330.json)
[![Languages](https://img.shields.io/badge/languages-48-2E8B57)](config/chirp3_hd_locales.json)
[![Videos](https://img.shields.io/badge/target%20videos-63%2C840-8A2BE2)](#-progress)
[![Gemini](https://img.shields.io/badge/scripts-Gemini%20API-4285F4?logo=googlegemini&logoColor=white)](pipeline/gemini_generator.py)
[![TTS](https://img.shields.io/badge/voice-Chirp%203%3A%20HD-EA4335?logo=googlecloud&logoColor=white)](pipeline/chirp_tts.py)
[![Format](https://img.shields.io/badge/format-9%3A16%20Shorts%20%7C%20Reels%20%7C%20TikTok-black)](#-anatomy-of-a-video)

</div>

---

> **அகர முதல எழுத்தெல்லாம் ஆதி**
> **பகவன் முதற்றே உலகு.**
>
> *"Every word begins with 'A', and every wonder in our universe begins from One Great Source!"*
> Kural 1, closing line of the English kids' script

---

## About

The *Thirukkural* is a 2,000 year old Tamil classic: 1,330 two-line couplets on virtue, wealth and love. It is one of the most translated works in the world, yet very little of it reaches children in a format they actually watch.

**Ceyarkai Kural** closes that gap with an end-to-end, data-first production system:

| | |
|---|---|
| **Verified corpus** | Every couplet collated letter by letter across five scholarly witnesses, with SHA-256 checksums |
| **Story-first scripts** | Each Kural gets a 7-scene storyboard and a hook, story, meaning and closing line written for ages 5 to 12 |
| **Real localization** | Scripts are culturally adapted per language, not machine-translated word for word |
| **Authentic Tamil** | Every video, in every language, recites the original Tamil couplet in the same narrator's voice |
| **Shorts-native** | 9:16 vertical, ~48 seconds, timed SRT captions with RTL support for Arabic, Hebrew and Urdu |

**1,330 Kurals × 48 languages = 63,840 short-form videos.**

---

## Anatomy of a video

Every video uses **Matched-Persona Audio Stitching**: one Chirp 3: HD persona (default `Leda`) narrates the story in the viewer's language, then recites the Kural in Tamil with the same voice, so the timbre never changes.

```mermaid
gantt
    dateFormat  ss
    axisFormat  0:%S
    title Kural video timeline (~48s, 9:16)
    section Viewer language
    Hook + culturally adapted story   :a1, 00, 24s
    section Tamil (ta-IN)
    Canonical Kural recitation + Olai Chuvadi scroll :a2, after a1, 9s
    section Viewer language
    Kid-friendly meaning + closing line :a3, after a2, 15s
```

| Segment | Time | Voice | On screen |
|---|---|---|---|
| 1. Hook + story | `0:00 to 0:24` | `<bcp47>-Chirp3-HD-Leda` | 7-scene animated storyboard |
| 2. Kural recitation | `0:24 to 0:33` | `ta-IN-Chirp3-HD-Leda` | Golden *Olai Chuvadi* Tamil scroll + native-script phonetic guide |
| 3. Meaning + closer | `0:33 to 0:48` | `<bcp47>-Chirp3-HD-Leda` | Moral and memorable closing line |

The Tamil segment is synthesized once per `(Kural, Persona)` and losslessly spliced at 24 kHz `LINEAR16`, so it is reused across all 48 languages.

---

## How the pipeline works

```mermaid
flowchart LR
    A[(5 scholarly<br/>witnesses)] --> B[build_and_verify_database.py<br/>1,330 Kurals + SHA-256]
    B --> C[Gemini API<br/>base.json storyboard]
    C --> D[Gemini API<br/>48 localized scripts]
    D --> E{validator.py<br/>schema · NFC Tamil<br/>Unicode script bounds}
    E -->|pass| F[srt_exporter.py<br/>captions + RTL]
    E -->|pass| G[chirp_tts.py<br/>3-segment audio stitch]
    F --> H[compiler.py<br/>chapter bundles + READMEs]
    G --> H
    H --> I([Animated 9:16 video])
```

---

## Progress

Snapshot from `python3 tk_pipeline.py status` (December 2026). Run it yourself for live numbers.

| Stage | Done | Target | |
|---|---:|---:|---|
| Verified Kural database | 1,330 | 1,330 | `██████████` 100% |
| Storyboards (`base.json`) | 870 | 1,330 | `██████▌░░░` 65% |
| Localized scripts | 4,960 | 63,840 | `▊░░░░░░░░░` 8% |
| SRT caption files | 4,960 | 63,840 | `▊░░░░░░░░░` 8% |
| Synthesized audio | 0 | 63,840 | `░░░░░░░░░░` 0% |

- **Chapters 1 to 7:** all 48 languages scripted and captioned (Chapter 1, *கடவுள் வாழ்த்து*, is the gold benchmark)
- **Chapters 8 to 87:** storyboards plus Tamil and English scripts
- **Chapters 88 to 133:** next up

### The three books

| Book | Tamil | Chapters | Kurals |
|---|---|---:|---:|
| Aram (Virtue) | அறத்துப்பால் | 1 to 38 | 380 |
| Porul (Wealth & Polity) | பொருட்பால் | 39 to 108 | 700 |
| Inbam (Love) | காமத்துப்பால் | 109 to 133 | 250 |

---

## 48 languages

Every language supported by Google Cloud Text-to-Speech **Chirp 3: HD**, tracked in [`config/chirp3_hd_locales.json`](config/chirp3_hd_locales.json).

| Region | # | Languages |
|---|---:|---|
| Indic | 10 | Tamil `ta-IN`, Hindi `hi-IN`, Bengali `bn-IN`, Telugu `te-IN`, Malayalam `ml-IN`, Kannada `kn-IN`, Marathi `mr-IN`, Gujarati `gu-IN`, Punjabi `pa-IN`, Urdu `ur-IN` (RTL) |
| Global | 1 | English `en-US` |
| East & Southeast Asia | 8 | Mandarin Chinese `cmn-CN`, Cantonese `yue-HK`, Japanese `ja-JP`, Korean `ko-KR`, Indonesian `id-ID`, Vietnamese `vi-VN`, Thai `th-TH`, Filipino `fil-PH` |
| Middle East & Africa | 4 | Arabic `ar-XA` (RTL), Hebrew `he-IL` (RTL), Turkish `tr-TR`, Swahili `sw-KE` |
| Americas & Western Europe | 6 | Spanish `es-US`, Portuguese `pt-BR`, French `fr-FR`, German `de-DE`, Italian `it-IT`, Dutch `nl-NL` |
| Central & Eastern Europe | 8 | Russian `ru-RU`, Ukrainian `uk-UA`, Polish `pl-PL`, Czech `cs-CZ`, Slovak `sk-SK`, Hungarian `hu-HU`, Romanian `ro-RO`, Bulgarian `bg-BG` |
| Southern Europe & Balkans | 4 | Greek `el-GR`, Croatian `hr-HR`, Serbian `sr-RS`, Slovenian `sl-SI` |
| Nordic & Baltic | 7 | Swedish `sv-SE`, Danish `da-DK`, Norwegian Bokmål `nb-NO`, Finnish `fi-FI`, Estonian `et-EE`, Latvian `lv-LV`, Lithuanian `lt-LT` |

Voice personas available: `Achernar`, `Achird`, `Aoede`, `Charon`, `Fenrir`, `Kore`, `Leda` (default), `Orus`, `Puck`, `Zephyr`.

---

## Quickstart

Core validation, SRT export and compilation need only the **Python 3.10+ standard library**. The Google SDKs are optional; every command has a zero-dependency REST fallback.

```bash
git clone https://github.com/sbmadhav/ceyarkai-kural.git
cd ceyarkai-kural
pip install -r requirements.txt   # optional: google-genai, google-cloud-texttospeech

python3 tk_pipeline.py status     # database + per-chapter 48-language progress
```

### CLI reference (`tk_pipeline.py`)

| Command | What it does |
|---|---|
| `status` | Database and per-chapter progress across all 48 languages |
| `validate` | Schema, NFC Tamil, Unicode script range and KaTeX safety checks |
| `export-srt` | SubRip captions with automatic RTL embedding |
| `compile` | Chapter roll-up JSON, `CHAPTER_XXX_INDEX.md` and per-Kural READMEs |
| `generate` | Storyboards and 48-locale scripts via Gemini, with checkpoint/resume |
| `synthesize-audio` | Matched-Persona Chirp 3: HD audio (WAV, optional MP3, retimed SRT) |
| `sync-locales` | Checks Google Cloud TTS for newly released Chirp 3: HD voices |
| `migrate` | Converts legacy monolithic packages to the per-Kural folder layout |

```bash
# Validate all 48 locales on Chapter 1
python3 tk_pipeline.py validate --chapter 1 --require-all-48

# Export captions and compile the chapter bundle
python3 tk_pipeline.py export-srt --chapter 1
python3 tk_pipeline.py compile --chapter 1

# Generate scripts for a new chapter with Gemini
export GEMINI_API_KEY="your-api-key"
python3 tk_pipeline.py generate --chapter 8 --workers 6

# Synthesize audio with Chirp 3: HD
gcloud auth application-default login
python3 tk_pipeline.py synthesize-audio --kural 1 --persona Leda --mp3 --retime-srt
python3 tk_pipeline.py synthesize-audio --chapter 1 --persona Leda --retime-srt
```

---

## Repository layout

```text
ceyarkai-kural/
├── config/
│   └── chirp3_hd_locales.json         # 48-language Chirp 3: HD registry (BCP-47, RTL, Unicode bounds)
├── data/
│   ├── thirukkural_1330.json          # Cross-verified 1,330-Kural database (SHA-256, 5 witnesses)
│   ├── chapters_133_index.json        # 3 Books (Paal) > Iyal > 133 Chapters
│   ├── chapter_XXX_database.json      # Per-chapter database slices
│   └── verification_report.json       # SHA-256 and multi-source collation audit
├── pipeline/
│   ├── models_and_paths.py            # Path resolvers, locale registry, DB loaders
│   ├── gemini_generator.py            # Parallel Gemini batch generator (checkpoint/resume)
│   ├── validator.py                   # Schema, NFC Tamil, Unicode script bounds, KaTeX safety
│   ├── srt_exporter.py                # SRT captions with RTL embedding and segment timing
│   ├── chirp_tts.py                   # Matched-Persona 3-segment audio stitcher
│   ├── compiler.py                    # Chapter bundles, indexes and per-Kural READMEs
│   └── migrate_legacy.py              # Legacy package migration
├── chapters/
│   └── chapter_001/                   # Gold benchmark: கடவுள் வாழ்த்து (480/480 scripts + SRTs)
│       ├── CHAPTER_001_INDEX.md       # Summary, storyboards, 48-language coverage matrix
│       ├── chapter_001_packages.json  # Compiled chapter bundle
│       └── kural_001/ ... kural_010/
│           ├── base.json              # 7-scene storyboard, palette, BGM/SFX, Tamil scansion
│           ├── README.md              # Per-Kural storyboard and script/SRT table
│           ├── locales/<bcp47>.json   # Culturally adapted scripts
│           ├── captions/<bcp47>.srt   # Timed subtitles
│           └── audio/<bcp47>.wav      # Synthesized audio (via synthesize-audio)
├── scripts/
│   ├── build_and_verify_database.py   # Builds and verifies all 1,330 Kurals
│   └── validate_and_render_chapter.py # Legacy 11-language Markdown renderer
├── tk_pipeline.py                     # Unified CLI
└── requirements.txt                   # Optional SDKs
```

---

## Sources

The corpus status is `COMPLETE_AND_VERIFIED`, cross-checked against:

1. **Project Madurai** (`PM0001`, `PM0153`): canonical open-access Unicode Tamil text and classical English translation archive
2. **Tamil Virtual Academy**, Government of Tamil Nadu (`tamilvu.org`): official *Paal* / *Iyal* / *Adhikaram* taxonomy and classical commentaries
3. **Rev. Dr. G. U. Pope (1886)** and **W. H. Drew / John Lazarus (1885)**: *The 'Sacred' Kurral of Tiruvalluva-Nayanar* (Oxford; Internet Archive `tiruvalluvanayan00tiruuoft`)
4. **Dr. V. V. S. Aiyar (1916)**: *The Kural, or The Maxims of Tiruvalluvar* (Bharadwaja Ashrama edition and Standard Ebooks CC0 edition)
5. **Thirukkural Critical Digital Corpus** (`ashwingopalsamy/thirukkural-tamil-dataset`, CC0-1.0, and `tk120404/thirukkural`): collation across six digital witnesses and three 19th-century printed scans, plus commentaries by Parimelazhagar, Dr. M. Varadarajan, Dr. Solomon Pappaiya and M. Karunanidhi

---

## Roadmap

- [x] Verified 1,330-Kural database with SHA-256 audit
- [x] 48-language Chirp 3: HD locale registry
- [x] Chapters 1 to 7 fully localized and captioned in all 48 languages
- [x] Storyboards for Chapters 1 to 87
- [ ] Storyboards for Chapters 88 to 133
- [ ] Full 48-language scripts for all 133 chapters
- [ ] Chirp 3: HD audio synthesis at scale
- [ ] Animation rendering and publishing to YouTube Shorts, Instagram Reels and TikTok

---

## Contributing

Native speakers are the most valuable reviewers here. If a script in your language reads unnaturally for a child, or a cultural adaptation misses, please open an issue or a PR against `chapters/chapter_XXX/kural_YYY/locales/<bcp47>.json`, then run:

```bash
python3 tk_pipeline.py validate --chapter <N>
```

<div align="center">

---

**யாதும் ஊரே யாவரும் கேளிர்**
*Every place is home, everyone is kin.*

Built by [Madhav Srinivasan](https://sbmadhav.com)

</div>
