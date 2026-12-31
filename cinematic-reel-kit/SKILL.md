---
name: cinematic-reel-kit
description: Autonomously makes a cinematic 9:16 reel from an uploaded talking video, Arabic or English, with auditable multi-engine word-synced captions, meaning-led 3D storytelling, camera cuts, transitions and clean voice. Use for "اعمل ريل", "اعمل الفيديو ده ريل سينمائي", "منتج الفيديو", "make a reel", or a scholar's talk sent with a request for a premium edit. No design questionnaire.
---

# Cinematic Reel Kit V5 — multi-engine speech + autonomous cinematic worlds

**One uploaded talking clip + "اعمل ريل" = one finished vertical MP4 and cover.** You, the host assistant, are the director. Analyze, choose, execute, visually review and correct; do not make the user design the reel. Do not ask about brand, prop, cut, camera, palette or soundtrack unless they specifically want a choice. Use an actual supplied/saved brand if available; otherwise select a coherent palette and no invented logo or CTA. The laptop version is available on request, not a default render. Reply in the user's language.

## 0. Setup
From the writable skill directory run `python3 scripts/setup.py`. V5 prepares **two independent local ASR families**: faster-whisper (small by default) and Vosk (Arabic MGB-2). A third decode with Whisper's alternate settings checks missed speech, but is not a third independent engine. Models are downloaded once when installation/network allows; no audio is uploaded. `python3 scripts/setup.py --asr-only` updates the speech dependencies without installing the renderer. If an engine fails, the surviving engine can supply a clearly flagged draft. Do not misrepresent fallback as consensus. Read `references/transcription-v5.md`, `references/directing.md`, `references/scenes.md` and `references/worlds-v4.md`.

## 1. Inspect the clip, not just its filename
`python3 scripts/inspect_clip.py VIDEO PROJECT`. Open `sheet.jpg` and `face.png`. Note existing captions, important facial expressions, original channel credit, crop, noise and possible underlying music. Decide the highest safe footage treatment:
- Clean, sufficiently large vertical face: full screen for intimate/important statements, card for context.
- Clean complete body and plain background: cutout can be used only after inspecting the actual cutout.
- Old, compressed, soft, busy or horizontal: card; never reconstruct a person's face with AI.
Use 3D metaphors especially when the source is visually repetitive or the talk becomes abstract, but return to the speaker when credibility, expression or context matters.

## 2. Exact words and timing
Run `python3 scripts/project.py PROJECT init` with **no --keep and no tail**; preserve the entire source by default. Visual edits are not speech cuts.
1. `python3 scripts/transcribe.py PROJECT` runs Whisper → Vosk → alternate Whisper by default; use `--lang en` with a compatible second-engine model for English. All recognizers work on the same original normalized audio. A successful run produces timed `words.json` plus an audit in `asr/source/consensus.json`. If only one family works, all unconfirmed words remain flagged. Do not make the user choose engines.
2. Read the complete transcript and compare the candidate texts and timing in `asr/source/consensus.json`. Review every disagreement/low confidence window in `asr/source/clips/*.wav` against the actual source audio when listening is available. Check names, numbers, negation, verses, hadith and dialect especially carefully; even unanimous machine output may be wrong. Existing subtitles or user exact wording are supporting evidence. Do not replace dialect with formal Arabic, paraphrase, complete a verse/hadith from memory, or guess missing words. If necessary, obtain a genuine third ASR candidate and import it with `--review-only --import-candidate FILE.json` (matching source hash and actual family).
3. Apply exact listening corrections using `--review-plan FILE.json` as documented in transcription-v5.md; never claim to have listened if unavailable. For a complete reviewed transcript, `--text right.txt` retains original timing evidence and explicitly marks estimates. For user-supplied exact SRT, `--srt FILE` estimates timing within subtitle cues. Inspect the resulting transcript and remaining uncertainty before the visual plan. A supplied correction or model vote is not proof of an acoustically verified timestamp. Do not invent sacred quotations. If exact sacred wording, a missing file, or another essential issue truly blocks responsible completion, disclose the issue/ask only then. Otherwise preserve the actual speech and flag unresolved captions. 
If supplied branding exists, use `brand.py PROJECT --logo LOGO --colors "#0B5ED7,#F2A900"` or `--use brand-kit.zip`, inspect `brand.jpg` and apply `--chip` if recolouring is forbidden. No logo or handle is invented. No endcard by default.

## 3. Prepare footage
`python3 scripts/prep_footage.py PROJECT --preview ...`; open `prep.jpg`, adjust, then run without `--preview`. Options: `--scan P`, `--lift .5`, `--bw`, `--caption x,y,w,h` for baked captions, `--focus`, `--rows A,B`, `--cutout`. Never cut out weak footage. Inspect `cutout.jpg` before allowing cutouts. Preserve visible source credit or add known credit using the project source field. Never identify the speaker by face alone.

## 4. Direct the edit (this is your creative job; do not ask the user)
Run `python3 scripts/director.py PROJECT analyze`. Read `analysis.json`: timed words, suggested phrase ranges, timing and pauses, catalogue, ASR status and review windows. Never build a literal religious interpretation on an unresolved line; keep the visual conservative until the wording can be checked. Read the whole talk for its narrative arc; make a plan that reflects what is actually said, rather than simply using whichever keyword occurs. Follow the indexed plan schema in `references/directing.md`. Save `director-plan.json`, then:
```bash
python3 scripts/director.py PROJECT compile --plan director-plan.json --footage card
python3 scripts/director.py PROJECT audit
```
Use `--footage full` or `cutout` only when step 3 supports it; card is the conservative default. The compiler keeps every timed word and source frame in order, generates captions, motion and cover, clamps transitions within their neighbours. The host assistant selects meaning-led shots, transitions, emphasis, and word-cued actions. Plan a clear visual opening without moving later speech to the front. For a continuous metaphor, change camera inside the same 3D scene rather than resetting its animation. Keep transition choices restrained: cuts for decisive changes of thought, softer dissolves for reflection, a light reveal when the meaning genuinely changes to relief; not an effect at every cut. Use only permitted stock prop IDs. V4 automatically favors full-frame immersive worlds for the ten enhanced IDs listed in worlds-v4.md, with captions placed in safe shaded areas. Use them only when they support the story; otherwise choose the speaker or a simpler symbolic prop. Avoid the repeated miniature-on-a-pedestal composition. For stories and religious talks choose natural, symbolic illustrations; do not depict God, prophets or angels or fabricate religious text. Prefer a few strong visual ideas over many random props; don't make all reels identical.
If you genuinely cannot author a semantic plan, `compile` without `--plan` runs the clearly labelled offline heuristic; it does not understand narrative like the host AI. The old manually authored project format and legacy transitions still work.

## 5. Sound, review, render
1. `python3 scripts/voice.py PROJECT` (no music or effects). Add `--isolate` if underlying music needs removal; check that words are not damaged. Original source audio is retained if not isolated; no music is generated or added. Preserve dialogue timing and final word; no automatic cut whoosh or dialogue fade. Only explicit requests warrant effects; keep them subdued, never on sacred recitation.
2. `python3 scripts/render.py PROJECT check --motion` and inspect `check.jpg` (every scene at three times) and `qc-layout.json`. `python3 scripts/render.py PROJECT transitions`; inspect `transitions.jpg` and `transitions.json` around boundaries. Correct warnings, cropped faces or captions, overcrowding, repeated motifs, weak contrast and inappropriate visual associations. Recompile/recheck or adjust non-text visual settings; run `director.py PROJECT audit` again. No final render until warnings are fixed or visually verified as intentional.
3. Inspect/check the final mix; where possible compare independent recognition of `check.wav` with the original exact words (`transcribe.py PROJECT --file check.wav`, which never overwrites the main transcript; inspect its separate mix-comparison.json). ASR differences make a listening checklist, not proof of audio loss. Do not claim that speech or isolation was heard/verified when not possible.
4. Optional draft playable preview: `python3 scripts/render.py PROJECT preview preview.mp4 --workers 1` (540×960). Preview and improve automatically; do not block on a design approval. Final: `python3 scripts/render.py PROJECT final reel.mp4 --workers 1` (1080×1920). One render at a time; use adequate runtime. The renderer verifies encoded frame count. `python3 scripts/render.py PROJECT cover cover.jpg`; inspect it. Make a deliberate cover from actual spoken words, not a fabricated hook.
5. Deliver reel + cover. Mention any transcript uncertainty, incomplete input, or render/audio limitations, briefly. Attribute known source, do not invent a name or credit. If they specifically want the device version, see `references/device.md`; inspect any user-supplied laptop photo for private material before use.

## Reference and maintenance
- `references/transcription-v5.md`: setup, independent families, review workflow, audit and fallback.
- `references/directing.md`: V3 plan, cuts, cameras, motion, audio, examples.
- `references/scenes.md`: all original 75 props and manual format.
- `references/worlds-v4.md`: immersive world selection, fallback and tests.
- `scripts/make_reel.py` provides an optional CLI fallback with timed words or local speech model, not a substitute for the host's semantic and visual reviews.
- `scripts/preview_props.py` renders standalone illustrations; `scripts/setup.py --preview-only` prepares the preview runtime.
- When user asks for edits, retain the project, adjust plan, validate and render again. Never overwrite the source.

## Licences
The code of this skill may be used and changed freely. Bundled components maintain their own licences in `licenses/`: Three.js (MIT), Cairo and Aref Ruqaa (OFL), DPDFNet voice model (Apache 2.0), and Robust Video Matting cut-out model (GPL-3.0, source PeterL1n/RobustVideoMatting, stored at half precision). Keep licence files when sharing; omitting `models/person.onnx` disables cutout.
