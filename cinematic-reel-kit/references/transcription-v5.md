# V5 — autonomous Arabic transcription and review

## Setup and defaults
Run `python3 scripts/setup.py --asr-only` once to install faster-whisper and the separate Vosk Arabic model where downloads are allowed. Full setup includes these by default. Original audio stays local. Default local model locations:
- `$REELKIT/whisper-small` (default root ~/.reelkit)
- `$REELKIT/vosk-ar` (official vosk-model-ar-mgb2-0.4; https://alphacephei.com/vosk/models)
- Optional stronger locally installed CTranslate2 Whisper via `REELKIT_WHISPER_MODEL` and `REELKIT_WHISPER_REVIEW_MODEL`. Both are still the Whisper family.
- An alternate-language Vosk model via `REELKIT_VOSK_MODEL` or `--vosk-model` (the bundled setup gets Arabic, not every language).

Neither speech model is included in the ZIP. They are prepared on installation and reused. Vosk is a second recognizer, not presumed more accurate for Egyptian dialect. Two Whisper configurations are not independent engines. An actual third model can be added by importing its raw results; no cloud service is required or called automatically. Dependencies/model download can fail in a restricted environment. The script records errors, uses successful candidates only, and flags single-family output. Do not ask the user to choose an engine. Use `--require-two` only for a workflow that must not proceed without two usable families (exit 2 with flagged draft). If all engines fail, no new transcript is generated; do not render invented captions.

## Run
```bash
python3 scripts/transcribe.py PROJECT
python3 scripts/director.py PROJECT analyze
```
Default processes identical 16 kHz PCM mono audio through faster-whisper word timestamps, Vosk word timestamps, and an alternate no-VAD Whisper pass. The latter helps reveal words missed by speech segmentation. Raw evidence includes confidence, start/end times and errors. Confidence scores differ by engine; never rank different engines by raw confidence. Per-family voting avoids counting repeated Whisper decodes twice. The time-aware aligner handles repeated words, Arabic diacritics/punctuation for comparison only and two/three-token clitic joins. Word spelling remains as selected; do not automatically convert dialect to standard Arabic. The primary stream is retained when engines disagree without an independently supported alternative. A lone candidate never silently adds or deletes words. Two other families agreeing may propose a change or insertion with temporal overlap; every such change is flagged. Agreement is not a guarantee of accuracy.

## Review before editing
- Read `PROJECT/asr/source/consensus.json`: one decision per aligned word/phrase or possible missed span. It contains original candidate texts, word times, family votes, decision reasons, source hash and output word indices.
- Review `review_windows` and listen to the corresponding short, timestamped `clips/wNNN.wav` files plus surrounding context as needed. Check the full transcript for context, even unflagged sentences. Prioritize names, negation, numerals and religious quotations. Directing should occur only after wording review; do not invent religious quotes or visual interpretations of unresolved phrases.
- If you genuinely listen to a window, use a review plan to select exact words and optionally measured starts in seconds. Other actual sources can be attested as `user_exact_text` or `visible_source_caption`, but remain unchecked against listening. Never produce a fictitious listening attestation. A third engine can provide further machine evidence, not proof.
- Use the current consensus source/transcript hashes and decision IDs. A plan can include only the decisions reviewed. Example **schema; replace example values using actual evidence**:

```json
{
  "source_sha256": "COPY_CURRENT_SOURCE_HASH",
  "transcript_sha256": "COPY_CURRENT_TRANSCRIPT_HASH",
  "decisions": [
    {"id": "d0012", "text": "الكلمة الصحيحة", "evidence": "audio_listened", "starts": [6.12, 6.48]}
  ]
}
```
```bash
python3 scripts/transcribe.py PROJECT --review-plan review-plan.json
```
The script validates review provenance and time span, saves first and preceding consensus snapshots, updates the compatible timed transcript and unresolved indices. Corrections with no measured timing retain or estimate timing; changes with uncertain timing are still flagged. Confirmed omissions may use an empty text field. The program cannot itself authenticate whether a reviewer actually listened, so `verified` remains false; reviewer attestations are stored separately. Do not mark decisions reviewed solely because models agree. For a completely reviewed verbatim transcript you can instead use `--text right.txt`; its timing is mapped from the previous transcript, not a claim of acoustic forced alignment. `--srt FILE` imports supplied text and estimates per-word starts. Legacy V4 behavior is still available explicitly through `--legacy`.

## Import another real recognizer
Use the exact hash recorded in `asr/source/engines.json`. A candidate must actually derive from that same normalized audio. The export format accepts:
```json
{
  "source_sha256": "COPY_EXACT_WAV_HASH",
  "engine": "provider-model-identifier",
  "family": "actual-model-family",
  "model": "model-version",
  "words": [
    {"word": "الصبر", "start": 0.4, "end": 0.78, "confidence": 0.93}
  ]
}
```
`confidence` may be null. Multiword segments are split with estimated times; label non-acoustic timings `"timing": "estimated"`. Never relabel another Whisper derivative as a separate family. Existing Whisper and Kaldi/Vosk names are canonicalized on import. Reconcile a candidate with saved recognitions:
```bash
python3 scripts/transcribe.py PROJECT --review-only --import-candidate other.json
```
If legitimately exported without local engines, `--engines '' --import-candidate a.json --import-candidate b.json` supports a completely imported consensus. Do not upload source material unless explicitly authorized and appropriate.

## Result files
- `words.json`: existing downstream caption format, list of [word, source start].
- `word_review.json`: unresolved zero-based output indices.
- `transcription_status.json`: engine families, transcript hash, review status.
- `asr/source/engines.json`, `engine-*.json`: raw normalized candidate evidence and failure details.
- `asr/source/consensus.json`, `clips/*.wav`: selected wording, disagreements, clips and reviewer attestations.
- `analysis.json`: director exposes status and review windows so the host can base symbolic visuals on reliable meaning.

After voice processing, run `python3 scripts/transcribe.py PROJECT --file check.wav`. Its separate `asr/check-*/mix-comparison.json` compares lexical sequence to source words and does not overwrite source transcript. Differences mean listen/check, not definitely missing speech. Preserve all dialogue and the final word. No additional automatic music, sound effects, or speech fade.

## Test offline
`python3 -m unittest discover -s tests -p 'test_asr*.py' -v`. Tests use synthetic candidate JSON, not a claim of model accuracy. For real speech, install both models, test several representative Arabic clips with verified human reference text and measure WER/CER/time alignment before claiming improved accuracy.
