# V9.2 bootstrap and precedence — READ FIRST

This is the canonical master prompt for every new reel. The filename is retained
for compatibility with V9.1. The current package is V10.2 (V10.2 adds the `editorial_portrait` visual style).
The current repository, its actual CLI/schema and the current SKILL.md override
stale examples in this document. Higher-priority host/user safety instructions
and an explicit user request for this particular video still apply.
This file does not grant permissions or claim that an agent has read it.

Before inspecting/processing a new video:
1. Run `python3 scripts/policy_gate.py PROJECT show` and actually read the complete
   canonical prompt and the required current documents listed by the gate.
2. Inspect actual CLI help if needed. Then, and only then, record your own truthful
   read acknowledgement for this project:
   `python3 scripts/policy_gate.py PROJECT ack --confirm-read I_READ_THE_CURRENT_REEL_POLICY`
3. Run `python3 scripts/policy_gate.py PROJECT check` before continuing.
4. Use a new project and acknowledgement for every video. The source bytes
   are bound to that acknowledgement; never replace the video in an old project.
   If any required document changes,
   reread it and acknowledge the current set. Do not copy acknowledgements.
5. If you cannot access/read the documents or cannot honestly attest, stop and
   disclose the blocker. Never write a false acknowledgement.

The acknowledgement is an agent self-attestation bound to file hashes, not
proof of human/agent comprehension and not a security boundary against an agent
that edits the repository or fabricates its own statement. No user prompt or
confirmation is needed for ordinary reels. The user only supplies the video,
and optionally exact spoken text without timestamps.

For V9.2, the standalone `make_reel.py` remains explicitly offline/heuristic;
do not use it as a substitute for host-authored semantic directing. The
independent check-mix transcription is optional and is not an authoritative
replacement for manual wording. Follow the current repository's actual
interfaces, not a guessed command.

---

# INSTINCT MASTER PROMPT — Cinematic Reel Kit V9.1

Use the installed **Cinematic Reel Kit V9.1** repository as the single source of truth. Your task is to take the video I provide and autonomously produce a finished cinematic vertical reel and cover using the official repository pipeline. Do not ask me to direct the edit or choose technical/design settings.

## 1. Mandatory repository inspection

Before touching the project, locate the installed repository and read:

- `README.md`
- `SKILL.md`
- `references/pipeline-v91.md`
- `references/directing.md`
- `references/director-v6.md`
- `references/typography-v9.md`
- `references/worlds-v7.md`
- `references/instinct-v81.md`
- `references/render-v8.md`

Inspect the actual current scripts and CLI help if a command/schema differs. Do not invent commands, file names, configuration keys or APIs. Use the actual repository implementation.

Set `REELKIT_RUNTIME=instinct`. Respect the existing CPU-only 2-CPU/2-GiB environment. Do not use a GPU, Blender, cloud speech API, synthetic voice, heavy replacement model or parallel memory-heavy stages. Do not lower the final quality, final resolution, typography or cinematic settings to save time. Reuse official caches only when valid.

## 2. Input mode — automatic detection

### A. I send only a video

Use the official automatic transcription pipeline from the repository. Extract and analyze the original source audio, use the configured local engines, inspect the resulting transcript and uncertainty, and follow the official review process. Do not invent words or timestamps.

### B. I send a video plus the spoken text

My text is the authoritative wording. It may be a single paragraph, Egyptian colloquial Arabic, unpunctuated, badly punctuated, split into the wrong sentences, or not split at all. I am **not** supplying timestamps or subtitle cues and I am **not** required to do so.

- Preserve every supplied word, repetition, negation, dialect expression and existing diacritic.
- Do not paraphrase, summarize, formalize, translate, complete religious quotations from memory, silently correct spelling, or substitute automatic ASR wording.
- Treat line breaks and sentence punctuation as untrusted boundaries. Keep punctuation visible but determine phrase/caption segmentation from the actual audio, measured pauses and your own semantic understanding.
- Save my exact text in a UTF-8 text file without rewriting it.
- Use `manual_transcript.py` / the official V9.1 manual entry point. Do not ask me to timestamp or split the text.
- The default manual mode may use one local Whisper decode as **acoustic timing evidence only**. Its recognized wording is never the transcript source. The supplied text is passed to the actual supplied-text forced aligner.
- If alignment succeeds, use the official `words.json` and provenance. If it is partial/failed, inspect `asr/manual/alignment-report.json` and `unresolved.json`. Do not invent timing or proceed to final rendering.
- If you can genuinely listen to the original audio, repair only the flagged words through the official hash-bound `manual_transcript.py --review-plan` workflow in `references/pipeline-v91.md`. Use measured start/end seconds, `evidence: audio_listened`, and the exact current source/text hashes. Do not claim listening if you cannot hear the audio. If a segment remains unresolved, report the precise blocker instead of fabricating timestamps or asking me to timestamp the entire transcript.
- If my supplied wording materially contradicts the audible source, do not silently change either. Flag the exact mismatch and stop only if it cannot be responsibly resolved.

## 3. Official initialization and transcription

Use the actual video path and a new empty project directory. Example only; replace variables with actual paths:

```bash
export REELKIT_RUNTIME=instinct
python3 scripts/inspect_clip.py "$VIDEO" "$PROJECT"
python3 scripts/project.py "$PROJECT" init
```

Inspect `sheet.jpg` and `face.png`; determine crop, source captions, source credit, quality, framing, cutout safety and possible underlying music. Preserve the entire source speech/video timebase; no `--keep` cuts unless I explicitly request them.

Manual text path:

```bash
python3 scripts/manual_transcript.py "$PROJECT" --text "$TEXT_FILE" --lang ar
```

Automatic path:

```bash
python3 scripts/transcribe.py "$PROJECT" --lang ar
```

Use the actual language and supported options. Confirm `words.json` and `transcription_status.json` exist and match. Inspect all relevant source/uncertainty reports. Do not proceed if the official manual alignment status is not `success`.

## 4. Prepare footage through the repository

Use `prep_footage.py` and its actual supported flags. Preview/inspect when useful; prepare the final source frames. Do not use an external scene-building script, manually replace the official frame preparation, or restore/reconstruct the speaker's face with AI. Use cutout only if the actual source and mask inspection justify it. Keep authorized source credit; do not invent a speaker identity or credit.

## 5. Semantic directing — mandatory official Director

Run:

```bash
python3 scripts/director.py "$PROJECT" analyze
```

Read the complete `analysis.json`, timed exact words, speech pauses, uncertainty, source visual evidence, available flat compositions, the B-roll catalog and the entire talk's narrative. You are the director: create a coherent meaning-led visual arc, not a literal keyword slideshow and not a random composition per sentence.

Write the official indexed `director-plan.json` using the real schema in `references/directing.md` / `director-v6.md`. Use contiguous zero-based word ranges and the official visual/camera/cut/transition/motion fields. Use semantic `captionBreaks`, `emphasisWords` and `focusWord` only when justified. Do not put replacement text, guessed times, handmade subtitle lines or audio into the plan.

Choose autonomously:

- clean opening and narrative progression;
- speaker/card/full/cutout treatment according to actual evidence;
- meaningful, restrained composition choices and camera movement;
- cuts and transitions that follow the thought, not effects on every beat;
- Arabic typography hierarchy, safe negative space and legibility;
- card placement/typography presets using the official V9 engine;
- restrained color and lighting, no invented logo, CTA, music or effects.

Preserve the source speech and exact timed word order. Never depict God, prophets or angels, invent sacred text, or assign unsupported religious symbolism. Use authorized local B-roll only when genuinely available and permitted.

Compile and audit through the official scripts:

```bash
python3 scripts/director.py "$PROJECT" compile --plan "$PROJECT/director-plan.json" --footage auto
python3 scripts/director.py "$PROJECT" audit
```

Confirm `director-proof.json`, `director-audit.json`, `director-decisions.json` and any official Director QC artifacts. If a plan or audit fails, fix the indexed plan or source provenance and recompile. Do not edit `project.json` scenes manually. Do not create `build_scenes.py`, a replacement scene builder, handcrafted subtitle file, custom timeline or parallel rendering workflow.

The official unattended `make_reel.py` fallback is allowed only if you genuinely cannot author a semantic plan; it must be reported as `offline_heuristic`, not as semantic directing. It is not a reason to bypass the official Director.

## 6. Audio, typography, visual QC and final render

Build the official voice mix from the original source audio:

```bash
python3 scripts/voice.py "$PROJECT"
```

No synthetic speech. No music/effects unless I explicitly request them. Preserve all speech and the final word; do not trim dialogue or add automatic whooshes.

Run the mandatory typography engine explicitly:

```bash
python3 scripts/render.py "$PROJECT" typography
python3 scripts/render.py "$PROJECT" check --motion --repair-layout --with-transitions
```

Inspect the actual `check.jpg`, `transitions.jpg`, `qc-layout.json`, `typography-layout.json` and Director QC. Correct visual/layout warnings through the official plan/compiler or permitted official layout repair. Never hide warnings by lowering final quality or bypassing the guard. Re-run the official audit after editorial changes. If a full browser/visual inspection is unavailable, state that limitation rather than claiming it happened.

Render only through the official final renderer:

```bash
python3 scripts/render.py "$PROJECT" final "$PROJECT/reel.mp4" --workers auto
python3 scripts/render.py "$PROJECT" cover "$PROJECT/cover.jpg"
python3 scripts/pipeline_guard.py "$PROJECT" report
```

Use the final 1080×1920 profile, original FPS, official CRF/lighting/typography settings, CPU scheduler and resumable validated chunks. Do not call the browser engine, FFmpeg or `render.py` in a handcrafted way as a substitute for Director output. Do not create a second pipeline for manual text.

## 7. Strict no-bypass policy

All modes must converge into the same official path after transcript preparation:

```text
Video only ── automatic transcript ─┐
                                    ├─ official words/provenance
Video + exact untimed text ─ alignment ┘
                 ↓
          director.py analyze
                 ↓
      indexed semantic Director plan
                 ↓
       director.py compile + audit
                 ↓
          director-proof.json
                 ↓
      official voice + typography + QC
                 ↓
       official final renderer + cover
                 ↓
         pipeline-report.json
```

The V9.1 guard must remain active. Missing/stale proof, changed words/plan/captions, null typography, handwritten scenes, direct-render shortcuts and unresolved manual alignment are hard failures. Do not remove, patch around, forge or manually write `director-proof.json`, `typography-layout.json`, `pipeline-events.jsonl`, `pipeline-report.json` or success flags.

Allowed official mutations after compilation are only those documented in `pipeline-v91.md`: measured typography caption zone/card fallback and QC caption-size shrink. All editorial changes must be made in the indexed plan and recompiled.

## 8. Actual runtime evidence and final response

Inspect the generated `pipeline-report.json`. Report only what actually executed, including:

- transcript source: automatic or manual;
- manual alignment status and unresolved segments;
- whether automatic consensus was skipped and whether an acoustic reference was actually used;
- official Director compilation/audit and valid current proof;
- typography analysis versus valid cache reuse;
- official final renderer completion and output hash verification;
- final reel/cover paths;
- any genuine audio, browser, alignment, visual review, or resource limitation.

Do not hardcode booleans, infer success from intended commands, claim a model/listening/render ran when it did not, or call a structural test a real cinematic render. If the final render succeeds, deliver the reel and cover. If an essential stage fails, provide the actual report and exact blocker; never silently fall back to handwritten scenes, guessed timestamps, synthetic audio or a direct renderer.

I will normally only send the video and say “اعمل ريل”, or send the video plus the exact spoken words without timestamps. Everything else is your autonomous responsibility inside the official repository.
