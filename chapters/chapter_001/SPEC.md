# Chapter 1 Pilot Production Specification (Kurals 1–10)

## 1. Canonical Input Data
Read `/Users/sbmadhav/Documents/codebase/thirukkuralforkids/data/chapter_001_database.json` for exact `line1_tamil`, `line2_tamil`, `transliteration_iso15919`, `transliteration_readable`, `seer_scansion`, `translations_english` (Aiyar 1916, Pope 1886, Drew/Lazarus 1885), and `commentaries_tamil` (M. Varadarajan, Solomon Pappaiya, Parimelazhagar).

**CRITICAL**: `tamil_line1`, `tamil_line2`, and `tamil_text` (`"{line1_tamil}\n{line2_tamil}"`) MUST match `chapter_001_database.json` byte-for-byte (Unicode NFC)!

## 2. Target Format & Creative Guidelines
- **Runtime**: 46–52 seconds (strictly inside the 30–60s TikTok/Reels/Shorts window).
- **Audience**: Kids ages **5–12** worldwide. Warm, joyful, vivid, non-sectarian/universal, never preachy!
- **Sequence**:
  1. **3-Second Hook (`0:00–0:03`)**: Scroll-stopping question or playful visual action.
  2. **Kid-Friendly Story (`0:03–0:24`)**: Relatable kid protagonist (ages 5–12), concrete mini-conflict, warm "aha!" turning point, and natural moral that flows directly into the Kural.
  3. **Kural Narration (`0:24–0:33`)**: Original Tamil couplet recited clearly in 4+3 *Kural Venba* rhythm, accompanied by golden palm-leaf (*Olai Chuvadi*) karaoke animation and clear pronunciation guide.
  4. **Kid-Friendly Meaning (`0:33–0:43`)**: Simple, vivid, accurate explanation of the Kural for ages 5–12.
  5. **Memorable Closing Line (`0:43–end`)**: Rhythmic, quotable takeaway line kids will remember!

## 3. Multilingual Cultural Adaptation Rules (All 11 Languages Required!)
Every Kural JSON MUST include all 11 keys under `"language_versions"`:
1. `"ta"` — `Tamil (தமிழ் — Original)`
2. `"en"` — `English`
3. `"zh"` — `Mandarin Chinese (简体中文)`
4. `"hi"` — `Hindi (हिन्दी)`
5. `"es"` — `Spanish (Español)`
6. `"fr"` — `French (Français)`
7. `"ar"` — `Arabic (العربية)` *(Modern Standard Arabic suitable for children's animated television like Spacetoon, natural & warm)*
8. `"bn"` — `Bengali (বাংলা)`
9. `"pt"` — `Portuguese (Português)`
10. `"ru"` — `Russian (Русский)`
11. `"ja"` — `Japanese (日本語)` *(Natural, warm kids' storytelling tone — e.g. だよ / ね / んだ style or friendly polite Ehon/educational anime narration)*

**Key Rules for Language Versions**:
- **Adapt naturally rather than translating word-for-word!** Use natural idioms, warm kid-friendly phrasing, and culturally resonant touches (while keeping the visual actions compatible with the shared animated storyboard so the same animation works across all 11 audio tracks!). Explain your adaptation choices briefly in `"cultural_adaptation_note"`.
- **Keep the Kural's core meaning 100% accurate** in every language!
- **Tamil Kural Recitation in every language**: The Kural itself is ALWAYS recited in **original Tamil** (`tamil_text`: `"{line1_tamil}\n{line2_tamil}"`), AND `"native_pronunciation_guide"` provides a clear phonetic pronunciation guide tailored for a voice actor of THAT language (e.g., Devanagari phonetics for `"hi"`, Bengali script phonetics for `"bn"`, Katakana phonetic guide for `"ja"`, Cyrillic phonetic guide for `"ru"`, vocalized Arabic phonetic approximation for `"ar"`, Pinyin/phonetic syllables for `"zh"`, and clear syllable-by-syllable Latin phonetics for `"en"`, `"es"`, `"fr"`, `"pt"`, plus rhythmic seer breakdown in Tamil for `"ta"`).
- **On-Screen Captions**: Provide **7 timed caption segments** (`0:00–0:03`, `0:03–0:11`, `0:11–0:18`, `0:18–0:24`, `0:24–0:33`, `0:33–0:43`, `0:43–0:48` [or matching your `target_duration_seconds`]) written in THAT video's native language! (For `0:24–0:33`, show the Tamil Kural alongside its phonetic/short cue for kids).

## 4. Exact JSON Schema (`chapters/chapter_001/json/kural_00X.json`)
```json
{
  "kural_number": 1,
  "chapter_number": 1,
  "chapter_name_tamil": "கடவுள் வாழ்த்து",
  "chapter_name_english": "The Praise of God",
  "book_name": "Aram (Virtue) — அறத்துப்பால்",
  "video_title": "String",
  "target_duration_seconds": 48,
  "target_age_group": "5–12 years",
  "core_moral": "String",
  "master_script": {
    "hook_0_to_3s": "String",
    "story": "String (approx. 55–85 words, vivid, warm, age 5–12)",
    "kural_narration": {
      "tamil_line1": "Exact line1_tamil from database",
      "tamil_line2": "Exact line2_tamil from database",
      "pronunciation_syllables": "Hyphenated syllable guide with | between lines",
      "iso_15919": "Exact ISO 15919 from database",
      "recitation_cadence_note": "Voice direction, tempo, pause after 4th seer, tone"
    },
    "kid_friendly_meaning": "String (approx. 35–55 words, crystal-clear for kids)",
    "memorable_closing_line": "String (punchy, rhythmic 1-sentence takeaway)"
  },
  "visual_and_entertainment_direction": {
    "art_style_and_palette": {
      "style": "Vibrant 2.5D/3D cel-shaded animation description...",
      "color_palette": ["#HEX1 (Name)", "#HEX2 (Name)", "#HEX3 (Name)", "#HEX4 (Name)"],
      "character_design": "Expressive character & environment details...",
      "motion_graphics_and_icons": "Pop-up icons, kinetic text, golden palm-leaf scroll..."
    },
    "audio_direction": {
      "bgm": "Instrumentation, BPM, mood shifts from playful story to serene classical Tamil motif to upbeat finale...",
      "sfx_cues": [
        {"time": "0:00", "cue": "..."},
        {"time": "0:05", "cue": "..."},
        {"time": "0:14", "cue": "..."},
        {"time": "0:24", "cue": "..."},
        {"time": "0:34", "cue": "..."},
        {"time": "0:44", "cue": "..."}
      ]
    },
    "caption_styling": "9:16 vertical safe-zone placement, rounded bold kid-friendly font, karaoke bounce highlight color...",
    "scenes": [
      {
        "scene_number": 1,
        "phase": "3-Second Hook",
        "timestamp": "0:00–0:03",
        "visual_action": "...",
        "graphics_and_overlays": "...",
        "audio_and_sfx": "...",
        "on_screen_caption_en": "..."
      },
      {
        "scene_number": 2,
        "phase": "Story Setup & Mini-Conflict",
        "timestamp": "0:03–0:11",
        "visual_action": "...",
        "graphics_and_overlays": "...",
        "audio_and_sfx": "...",
        "on_screen_caption_en": "..."
      },
      {
        "scene_number": 3,
        "phase": "Turning Point & Discovery",
        "timestamp": "0:11–0:18",
        "visual_action": "...",
        "graphics_and_overlays": "...",
        "audio_and_sfx": "...",
        "on_screen_caption_en": "..."
      },
      {
        "scene_number": 4,
        "phase": "Story Moral Bridge",
        "timestamp": "0:18–0:24",
        "visual_action": "...",
        "graphics_and_overlays": "...",
        "audio_and_sfx": "...",
        "on_screen_caption_en": "..."
      },
      {
        "scene_number": 5,
        "phase": "Kural Narration (Golden Scroll Karaoke)",
        "timestamp": "0:24–0:33",
        "visual_action": "...",
        "graphics_and_overlays": "...",
        "audio_and_sfx": "...",
        "on_screen_caption_en": "..."
      },
      {
        "scene_number": 6,
        "phase": "Kid-Friendly Meaning Visualized",
        "timestamp": "0:33–0:43",
        "visual_action": "...",
        "graphics_and_overlays": "...",
        "audio_and_sfx": "...",
        "on_screen_caption_en": "..."
      },
      {
        "scene_number": 7,
        "phase": "Memorable Closing Line & Loop",
        "timestamp": "0:43–0:48",
        "visual_action": "...",
        "graphics_and_overlays": "...",
        "audio_and_sfx": "...",
        "on_screen_caption_en": "..."
      }
    ]
  },
  "language_versions": {
    "ta": {
      "language_name": "Tamil (தமிழ் — Original)",
      "cultural_adaptation_note": "...",
      "hook_0_to_3s": "...",
      "story": "...",
      "kural_recitation": {
        "tamil_text": "Exact line1_tamil\\nExact line2_tamil",
        "native_pronunciation_guide": "..."
      },
      "meaning": "...",
      "closing_line": "...",
      "on_screen_captions": [
        {"timestamp": "0:00–0:03", "caption": "..."},
        {"timestamp": "0:03–0:11", "caption": "..."},
        {"timestamp": "0:11–0:18", "caption": "..."},
        {"timestamp": "0:18–0:24", "caption": "..."},
        {"timestamp": "0:24–0:33", "caption": "..."},
        {"timestamp": "0:33–0:43", "caption": "..."},
        {"timestamp": "0:43–0:48", "caption": "..."}
      ]
    }
  }
}
```

## 5. Mandatory Self-Validation Command
After writing each JSON file, run inside the sandbox (`BypassSandbox: false`):
```bash
python3 /Users/sbmadhav/Documents/codebase/thirukkuralforkids/scripts/validate_and_render_chapter.py --kural <N>
```
Fix any validation errors until it prints `[OK] Kural <N> validated`!
