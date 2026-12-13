# Human Tamil Kural Recitation Overrides

Drop a studio or native-speaker Tamil Kural recording here named `kural_001.wav` (or `.mp3`, `.m4a`, `.flac`).

When `pipeline/chirp_tts.py` synthesizes any of the 48 languages for that Kural, it automatically detects the human recording here, normalizes it to 24 kHz 16-bit mono WAV via `ffmpeg`, and stitches it cleanly between the localized story and meaning segments in place of AI TTS.
