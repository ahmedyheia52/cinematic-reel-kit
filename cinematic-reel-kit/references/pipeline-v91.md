# V9.1 — Official pipeline and manual transcript input

## Contract

The user may send the video plus only the exact spoken words, as one unformatted paragraph. No timestamps, subtitle file, speaker labels, sentence breaks, punctuation corrections or visual choices are required. The manual text is the authoritative **wording**; the original video/audio is the only acoustic timing source. Do not synthesize speech, replace the text with an ASR result, formalize Egyptian Arabic, paraphrase, complete a religious quotation, or infer timestamps from sentence length.

The raw text is stored in `transcript-manual.txt`. Whitespace/newlines are not a sentence contract. Standalone punctuation is retained with an adjacent spoken token; no letters, negation, repetition or diacritics are intentionally removed. The raw text hash and the canonical timed words hash are separate.

## Entry points

```bash
# Recommended when the user sends raw text, no timing:
python3 scripts/manual_transcript.py PROJECT --text exact-spoken-text.txt --lang ar
# Equivalent V9.1 alias:
python3 scripts/transcribe.py PROJECT --text exact-spoken-text.txt --lang ar
# Unattended official CLI (offline heuristic Director, not host semantic directing):
REELKIT_RUNTIME=instinct python3 scripts/make_reel.py VIDEO PROJECT --text exact-spoken-text.txt --lang ar
```

`make_reel.py` also supports mutually exclusive `--words` (genuinely timestamped input) and `--srt`. `--text` cannot be combined with automatic consensus/candidate options. Use `--alignment-method forced` to skip the single acoustic reference decode; default `auto` uses one Whisper decode only as timing evidence and then supplied-text forced alignment. Neither mode uploads audio or downloads a model during execution. Existing local faster-whisper model/dependencies are required.

## Acoustic alignment (not transcript generation)

1. Normalize the original `a.wav` to 16 kHz mono PCM and hash it. Respect the video frame timebase.
2. Tokenize the exact user text by whitespace; do not trust line breaks or sentence punctuation.
3. Optional default single Whisper decode provides a **timing reference only**. Its wording is never copied to `words.json`. Lexical matches are measured; weak coverage falls back to VAD/active-time candidate seeds.
4. Run the existing local Whisper cross-attention supplied-text aligner in bounded CPU windows. Candidate seeds only choose windows; they are not output timings. Validate exact lexical sequence, count, finite probability, audio bounds, nonzero duration, monotonic starts and overlap. The no-reference path uses a stronger probability floor.
5. If every token passes, publish the exact supplied wording with actual aligner starts, `transcription_status.json`, and an audit report. This is model-derived timing, not human verification. If any token fails, publish no `words.json`; save candidates and explicit unresolved indices/reasons.
6. Cache only successful alignment for the same normalized audio hash, exact text hash, model file hash, language, method, probability threshold and implementation revision/hash. Any change invalidates it. Partial/failing runs are not cached as successful.

Artifacts:
- `transcript-manual.txt`
- `asr/manual/alignment-report.json`
- `asr/manual/acoustic-reference.json` (optional; timing evidence only)
- `asr/manual/forced-alignment-candidates.json`
- `asr/manual/unresolved.json` (partial/failure)
- `words.json`, `word_review.json`, `transcription_status.json` only after successful alignment/review.

## Host-only listening repair

If alignment is partial, the host should inspect/listen to the actual original audio and repair only the flagged indices. Never claim listening if the host cannot actually hear it. Do not ask the user for a timestamped transcript merely because the input is untimed.

`manual-review.json`:

```json
{
  "source_sha256": "copy from alignment-report.json",
  "manual_text_sha256": "copy from alignment-report.json",
  "decisions": [
    {"index": 12, "start": 3.42, "end": 3.61, "evidence": "audio_listened"}
  ]
}
```

Indices are zero-based. The plan must cover **every** unresolved index exactly once, contain actual measured finite start/end seconds, and match both current hashes. The repair may not change wording or resolve non-flagged words. The official review command validates monotonicity, bounds and nonzero durations before publishing. If listening is unavailable or the word cannot be located, report the blocker and do not invent timing.

```bash
python3 scripts/manual_transcript.py PROJECT --review-plan manual-review.json
```

The report records which words were host-attested. It does not label the entire transcript human-verified unless a separate full listening review actually happened.

## Same Director pipeline for every source

```text
Video + optional exact untimed text
             │
     inspect_clip.py / project.py init
             │
  ┌──────────┴──────────┐
  │                     │
Automatic ASR      Manual exact text
  │                + acoustic alignment
  └──────────┬──────────┘
             │
     official words.json + provenance
             │
        director.py analyze
             │
   host-authored indexed semantic plan
             │
        director.py compile + audit
             │
       director-proof.json
             │
     voice.py (original source audio)
             │
     render.py typography / check
             │
     official final renderer + cover
             │
        pipeline-report.json
```

The host reads `analysis.json`, the whole spoken narrative and visual evidence; writes an indexed plan using `references/directing.md`; and lets the official compiler build every scene/caption. Do not use a handwritten `build_scenes.py`, manual subtitle files, direct `project.json` scene injection, or a separate renderer. If the host cannot author a semantic plan, the official fallback remains explicitly `offline_heuristic_v6` and is not represented as semantic AI directing.

Manual input punctuation remains visible but does not automatically split Director phrases or typography groups. Use measured audio pauses, timing, and host-authored `captionBreaks` based on meaning. Preserve negation, word order and exact text.

## PipelineGuard

`director.py compile` invalidates stale proof/layout, compiles, audits exact caption word sequence and full source coverage, then writes `director-proof.json` containing current compiler/guard hashes, words/plan/audit hashes, transcription status hash and the exact compiled project baseline. `render.py` requires that proof for typography, check, preview, final, cover and internal batch workers.

Rejected:
- missing/stale Director proof or changed compiler/guard;
- missing/mismatched transcript provenance;
- altered `words.json`, plan, audit, caption text/timing, scene count or project semantics;
- null/changed V9 adaptive typography configuration;
- arbitrary footage/scene edits after compile;
- missing/stale typography layout proof before actual rendering.

Allowed after Director compilation: the official typography engine may set its measured `captionZone` and downgrade full footage to a locked card; measured QC may only shrink an existing caption size without changing words/timing. All other edits must go back through the indexed plan and recompile.

This is a structural guard against accidental workflow shortcuts and stale data, **not** a cryptographic security boundary against deliberate repository/proof editing. The host must not edit or forge proof/report files.

## Runtime report

`pipeline-events.jsonl` is written only after actual completed stages. `pipeline-report.json` includes current proof-bound events, stage process results, artifact hashes and a derived summary. Typography records whether it actually analyzed or reused a valid cache. Final completion requires a current official renderer event and matching output hash; absent stages are not success. The report is not proof of human visual/audio review.

```bash
python3 scripts/pipeline_guard.py PROJECT report
```

## Migration

For an existing project with genuinely timestamped words but no V9.1 status:

```bash
python3 scripts/pipeline_guard.py PROJECT import-words --words PROJECT/old-words.json
python3 scripts/director.py PROJECT compile --plan PROJECT/director-plan.json --footage auto
```

The import validates exact monotonic supplied starts and records `verified:false`; it does not generate timing. Existing manual `project.json` scenes must be recreated through the official Director plan. Direct legacy final rendering is intentionally blocked in V9.1.

## Limits

Whisper cross-attention alignment is model-dependent, especially on dialect, overlapping speech, long silence, music and noisy audio. Low confidence, token mismatch or impossible timing stops the pipeline; no proportional/estimated timing is silently published. CPU-only 2 GiB execution may take longer. No real speech accuracy or full browser render is guaranteed without testing on the target environment and actual source.
