# V5 transcription test report

## Verified locally
17 automated tests passed using synthetic Arabic candidate transcripts and PCM WAV fixtures:
- Word agreement, independent family de-duplication, Arabic clitic joins, repeated words, explicit negation, stronger cross-family candidate, no lone-engine insertion/deletion.
- Per-word time aggregation, timing disagreement, final-frame bounds, estimated timings.
- Failure fallback, strict two-family mode and audio-hash rejection.
- Exact supplied text corrections and audio-review plan validation.
- Full imported-candidate pipeline, generated review WAVs, saved provenance, third candidate re-reconciliation, review-plan application, and director analyze/compile/audit compatibility.
- Source transcript and audit files remained byte-for-byte unchanged while checking the final audio mix.
- SRT compatibility with estimated word timing.
- Python compilation succeeded.

## Not verified in this environment
The actual faster-whisper and Vosk dependencies/model weights were not installed. No genuine acoustic recognition, Arabic dialect accuracy benchmark, human listening verification or full reel render was performed for this V5 change. The synthetic audio/recognizer results test the integration and comparison logic, not model accuracy. Setup can download/install both models in an environment allowing their sources; use actual reference transcriptions to assess accuracy. The new package does not add any speech model weights or alter the V4 art assets, camera system or transition renderer.

## Preservation fix
Voice processing now recognizes editing versions >=3, keeping the final spoken word at full level without V4 accidentally using the old automatic dialogue fade.
