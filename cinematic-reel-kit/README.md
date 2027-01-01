# Cinematic Reel Kit — V11

## Caption rules are binding for every project

The caption contract lives in [docs/CAPTION-RULES.md](docs/CAPTION-RULES.md): two tiers
with the display tier in Aref Ruqaa, a readable normal tier of one or two lines,
pulses on the spoken clock, emphasis only when the voice and the meaning earn it,
contrast measured against the picture, the block inside its band, the mark top right,
a palette per video, and no 3D.

These rules are not advice for one clip. They apply to any project this kit builds,
and the checks are the judge:

```
python3 scripts/caption_rules.py PROJECT                 # static rules
python3 scripts/caption_rules.py PROJECT --tiers t.json  # + rendered contrast
python3 scripts/caption_rules.py --engine                # engine-side rules
python3 -m unittest tests.test_caption_rules             # the checks are tested too
```

`render.py check` runs them and stops the build, naming the rule, when one is broken.
Every check has a test that breaks its rule and asserts the check catches it.
**V11: the flat kit.** Same pipeline, same Director entry, same render entry; no 3D anywhere, and captions drawn exactly as the upstream source draws them.

## V11.1: the brand step and the emphasis roles cannot be skipped silently

Two documented steps were being lost without a word: `brand.py` writes a logo only when it is given one (`--logo`), and the caption compiler stamped the Director's emphasis index on a line while pinning every line to the `mid` role and one fixed size, so the `accent` role never applied and a reel could render with no mark and no emphasis at all.

Both are now enforced:

- `typography.py` compiles the line carrying the Director's emphasised word in the `accent` role (900/235, accent ink) and drops the fixed size, as the role ladder above describes.
- `director.py compile` fails if a beat names `emphasisWords`/`focusWord` and the compile produces no accent line for that beat.
- A project with no `logo_dark.png` prints a loud NO BRAND LOGO banner at compile. Set `REELKIT_REQUIRE_BRAND=1` to make a missing logo fatal; do that for any user with a saved brand.
- `brand.py` prints NO LOGO IN THIS PROJECT when it runs without a mark, and exits non-zero under `REELKIT_REQUIRE_BRAND=1`.
- `pipeline_guard.py report` records `brand_logo_present`, `scenes_with_emphasis` and `scenes_with_accent_role`, and warns loudly when a scene names an emphasis word but compiles none.

The documented order is unchanged: `brand.py` → `director.py analyze|compile|audit` → `voice.py` → `render.py typography` → `render.py check` → `render.py final` → `render.py cover` → `pipeline_guard.py report`.

## V11: what this version is

Two changes, nothing else moved.

**Captions follow the source.** The role ladder, sizes, weights, colours, entrance, exit and the layout band are the upstream engine's, verbatim: `small` 400/100, `mid` 900/165, `key` 900/235, `huge` 900/330, `accent` 900/235 accent ink, `pill` 900/145 pill ink, the Aref Ruqaa key font with Cairo for everything else, the source's own ink rule per page, and its fade-and-blur word entrance. The two-tier display caption, the kashida stretch, the gold gradient, the chin placement, the lead tier, the per-word pixel ink, the one-ink-per-line override and the caption scrims are gone.

**There is no 3D path.** `engine/props.js`, `engine/core3d.js`, the three.js vendor tree, the world engine and the prop tools are deleted, not disabled. The pure maths helpers now live in `engine/editing/geometry.js` with no three import. The Director rejects a beat that asks for a 3D prop.

A drawn style replaces what the props did: `illustration` puts a code-drawn figure in a drawn place - a doorway, a barred window, a rain-streaked window, a lantern niche, an open room - with light that carries the meaning. The figure stands, turns, gestures or walks, and the whole scene is data: place, figure, light, cue. See [the scene reference](references/scenes.md).

Three flat composition types sit beside it, and they are library types any clip can select:

| type | takes | draws |
| --- | --- | --- |
| `timeline` | `groups: [{label,count},{label,count}]`, `cue` | two runs of marks on one baseline with a seam between them that opens on cue |
| `repeat` | `phrase` (optional), `qualifier`, `cue` | a phrase once on a plate, one bracket closing it, the qualifier beneath |
| `count` | `count`, `label`, `attribution`, `cue` | marks counted onto a baseline, a brace carrying the number, the source plate beneath |

They sit beside `ruler`, `multiply`, `months` and `referent` and are chosen the same way:

```json
{"start":17,"end":27,"visualStyle":"infographic_motion","infographic":"timeline",
 "composition":{"groups":[{"label":"جمادى الآخرة","count":30},{"label":"رجب","count":30}],"cue":2.2}}
```

The Director validates each type's data at compile time. Nothing in the compositions names a particular clip's words; the scene supplies them.

Unchanged: `director.py analyze|compile|audit`, `render.py` and its checkpointing, `project.json` shape apart from the optional `composition` object, the portrait and cutout work, the palette sampling, the policy gate (revision `v11-flat-typography-1`).

## V10.2: `editorial_portrait`

A sixth visual style for the existing Director and renderer, reproducing the circular-portrait reference edit:

- the speaker's **real prepared cutout** (`prep_footage.py --cutout --color --clean`) is masked into a **filled accent disc**: the head sits inside the circle while the shoulders and chest stay outside it, drawn over and below the disc, as in the reference — not a full-body cut, and not a circle drawn beside the speaker;
- **measured ticks** sit on that disc's own circumference: 72 of them, one every 5°, every sixth major, two fixed lengths;
- the portrait stays in **colour** unless the edit asks for monochrome (`portraitMono`), and `compile` refuses the style on a luminance-only cutout;
- the **caption** is two tiers: a thin lead-in line above one large accent sentence. **Superseded in V11**, where captions follow the upstream source exactly; the portrait style keeps its disc, ticks and colour treatment.
- **every colour comes from the palette** (the reel's palette, or one sampled from the video itself with `scripts/palette_from_video.py`). There is no fixed accent colour in the style's code;
- **no empty shape**: no free-floating circle, rectangle, arc, dot or ruler, no top rail, no ghost word behind the speaker.

Select it on a beat that has the cutout: `{"start":0,"end":7,"footage":"cutout","visualStyle":"editorial_portrait"}`. `compile` adds the disc's head position and the measured caption band above it, `audit` refuses the style without the real cutout, and `INFO` reports the same warning. Existing styles, `cinematic_3d`, the 3D worlds, transitions, V9 typography and pixel-aware caption ink are untouched. Tests: `node tests/test_editorial_portrait_v102.mjs`, `python3 -m unittest tests.test_visual_styles_v102 tests.test_palette_from_video_v102`. See [the V10.2 test report](V10.2-TEST-REPORT.md) and [the style contract](references/visual-direction-v10.md).

Palette from the video itself:

```bash
python3 scripts/palette_from_video.py PROJECT            # prints accent, page and the --colors pair
python3 scripts/brand.py PROJECT --colors "#AF162D,#E6DEDA"
```

## V9.2: repository-first automatic policy loading
**Do not send the master prompt with every video.** Install the full repository
as the active Instinct skill/repository (including root `AGENTS.md`, `SKILL.md`
and `INSTINCT-PROMPT-V9.1.md`). The canonical master is embedded; the legacy
filename is retained. For each new reel the host must read it and the current
required references before processing, then truthfully acknowledge that exact
file set for the new project:

```bash
export REELKIT_RUNTIME=instinct
python3 scripts/policy_gate.py PROJECT show
python3 scripts/policy_gate.py PROJECT ack --confirm-read I_READ_THE_CURRENT_REEL_POLICY
python3 scripts/policy_gate.py PROJECT check
```

`show` prints the canonical master and lists required files/hashes. `ack` creates
the project directory if needed. It is a truthful agent self-attestation, not
proof of reading/comprehension. It binds all required documents to hashes;
changes invalidate it. Each project is bound to one exact source video; use a new
project and fresh acknowledgement for every video. Official transcript CLI, Director analysis/compile and
rendering reject missing/stale acknowledgements. Director proof and runtime
report record the policy state. Old projects require a fresh acknowledgement
and Director recompilation before final render. Do not copy acknowledgement
files between projects. The offline `make_reel.py` accepts a new directory
containing only this acknowledgement; it remains an explicitly heuristic CLI.
Instinct must actually discover/load the installed skill or `AGENTS.md`; a ZIP
alone cannot force a host that ignores repository instructions to read it.

## V9.1: exact spoken text without timestamps

When the user sends a video and the spoken words as plain Egyptian Arabic/Arabic/English text, **the supplied wording is authoritative**. Newlines, sentence splitting and punctuation are not trusted as timing or sentence boundaries. The text is never paraphrased or replaced with ASR output.

```bash
REELKIT_RUNTIME=instinct python3 scripts/make_reel.py input.mp4 PROJECT \
  --text exact-spoken-text.txt --lang ar
```

The manual path skips the automatic multi-engine transcript/consensus. By default it may run **one local Whisper acoustic reference decode for timing seeds only**; that decoded wording is never used as output. It then runs supplied-text Whisper cross-attention forced alignment. `--alignment-method forced` skips the reference decode and uses speech-activity candidate windows. Candidate seeds are never published as word timestamps. If any word cannot be aligned safely, `words.json` is not published and the pipeline stops before Director/render. Inspect `asr/manual/alignment-report.json` and `unresolved.json`. A host who genuinely listens to the original audio may resolve only the flagged words with an official hash-bound review plan:

```bash
python3 scripts/manual_transcript.py PROJECT --review-plan PROJECT/manual-review.json
```

The user never has to provide timestamps or correct sentence boundaries. See `references/pipeline-v91.md` for the exact review schema, evidence limits and cache behavior. `transcribe.py PROJECT --text FILE` also delegates to this V9.1 manual path; the old estimate-based behavior is available only with explicit `--legacy`.

## V9.1: official pipeline enforcement

`director.py compile` now writes a hash-bound `director-proof.json` only after successful exact-word/full-source audit. The official renderer fails closed without valid transcript provenance, Director proof, unchanged indexed plan/word stream, and active `{"version":9,"mode":"adaptive"}` typography. Handwritten `project.json` scenes, direct `render.py final` without Director, null typography, stale words or altered captions are rejected. Only official typography negative-space fallback and QC caption-size shrink are allowed after compilation. `render.py` verifies the typography layout cache after analysis; worker processes also check the proof. `pipeline-report.json` records actual completed stages, hashes and unresolved manual alignment; missing stages are not reported as success. This is structural provenance, not protection against deliberately editing the repository code or proof files.

For a host-authored semantic plan (preferred):

```bash
python3 scripts/director.py PROJECT analyze
# Host reads analysis.json and writes the indexed director-plan.json.
python3 scripts/director.py PROJECT compile --plan PROJECT/director-plan.json --footage auto
python3 scripts/director.py PROJECT audit
python3 scripts/voice.py PROJECT
python3 scripts/render.py PROJECT typography
python3 scripts/render.py PROJECT check --motion --repair-layout --with-transitions
python3 scripts/render.py PROJECT final PROJECT/reel.mp4 --workers auto
python3 scripts/render.py PROJECT cover PROJECT/cover.jpg
python3 scripts/pipeline_guard.py PROJECT report
```

`REELKIT_CHUNK_SECONDS` sets the checkpoint length of a final render in output seconds; the default is `6` and leaving it unset keeps the existing behaviour. It changes only how the same render is split into resumable pieces — frames, quality, transitions, timing and the concatenated output are unchanged — so a host whose command window is shorter than one checkpoint can finish the same render in more, smaller batches:

```bash
REELKIT_CHUNK_SECONDS=1 python3 scripts/render.py PROJECT final PROJECT/reel.mp4 --workers auto
```

`REELKIT_CUTOUT_RESUME=1` makes `prep_footage.py --cutout` resumable. It keeps the mattes already written to `p/`, restores the saved head positions from `head.json` and continues from the first missing frame instead of starting over, so a cutout pass that is interrupted by a short command window can accumulate across runs. Unset, the pass wipes and rebuilds the mattes exactly as before. The matting model carries state between frames, so a resumed pass restarts that state at the resume point: the first frames after a resume can differ slightly from one uninterrupted run. Keep the same `--color`/`--clean` flags on every resume, since the prepared assets and `cutout-meta.json` must describe the same pass.

`make_reel.py` remains an unattended **offline heuristic** fallback, not a substitute for the host's semantic directing/visual review. Existing projects with genuinely timestamped `words.json` but no V9.1 provenance can be explicitly migrated (no timing invented): `python3 scripts/pipeline_guard.py PROJECT import-words --words existing-words.json`, then recompile Director. Old direct/manual renderer projects must be recompiled through Director; no silent legacy bypass is provided.

## Inherited corrected V9: adaptive card placement + Arabic typography

The following section documents the inherited corrected V9 geometry/typography build. Full self-contained skill archive; Instinct can install it over its existing repo. Preserve environment configuration and review the git changes before committing.

## What changed
- Fixed the legacy V9 fixed card caption band (238–754 / center 496). A card is now drawn using the same destination rectangle used by the caption geometry. This works for simple cards and `speaker_card` composites. Source crop `auto.card` is **not** the destination.
- In a logical 1080×1920 frame, calculate the free safe vertical intervals above and below the complete framed card (including its 26px backing on plain cards). Select the larger; exact ties prefer above. Center the complete measured text block vertically within that interval and horizontally at x=540. Fit the block to the selected band and clip the entire caption layer, including scrim and reveal, to it.
- Per-scene `cardPlacement`: `top`, `middle`, `bottom`. Optional numeric `cardY` is the destination top in logical pixels and overrides placement, clamped so the frame fits. New compiled scenes alternate bottom/top by default; explicit author choices take precedence. Existing V9 scenes without placement preserve their previous lower card position; their captions are recalculated from real geometry. The card frame is stable during an adaptive scene, while video content can still zoom. Legacy non-adaptive scenes and covers retain their old framing.
- Full and prop-only scene candidate ranking/face exclusion are unchanged. The full→card safety fallback now uses real card geometry. Card transitions that move the card or would overlap the other caption band are hard-cut for safety; compatible stationary dissolves/dips remain. Non-card transitions are unchanged.
- Arabic typography adds four selectable styles (Cairo, Aref Ruqaa, Noto Naskh Arabic, Noto Kufi Arabic). Cairo and Aref Ruqaa were already bundled; the two unmodified Noto Bold fonts are newly bundled with their OFL license. Each scene chooses a coherent font/weight/spacing hierarchy. Focus can be larger **and a different family**, not just color. English focus uses Cairo; a supplied brand font takes precedence as before. No automatic alteration of speech, punctuation or diacritics.
- The selected geometry is computed once per scene, cached in `typography-layout.json`. The internal cache revision changes without changing V9's public version. Any project/crop/position/style, prepared frame, font or engine change invalidates the relevant analysis and render cache. An old/manual card caption lock is ignored if it does not match the largest actual safe band.

## Run in Instinct
Install the complete archive in the existing skill directory and run the normal autonomous pipeline (use the supplied `SKILL.md`). Keep the existing 2-CPU/2-GiB, CPU-only environment, no Blender or GPU dependency.

```bash
# First installation, or only if existing dependencies are missing:
python3 scripts/setup.py

# Normal automatic offline pipeline (the host-directed workflow is preferred):
REELKIT_RUNTIME=instinct python3 scripts/make_reel.py VIDEO PROJECT
# Optional when working on an existing prepared project:
python3 scripts/director.py PROJECT compile --plan director-plan.json --footage auto
python3 scripts/render.py PROJECT typography
python3 scripts/render.py PROJECT check --motion --repair-layout --with-transitions
python3 scripts/render.py PROJECT final PROJECT/reel.mp4 --workers auto
```

`render.py typography` forces re-analysis; check/final already do so when the cache is stale. Inspect `typography-layout.json` for the card bounds, chosen side, band dimensions and review flags. The final rendered profile remains 1080×1920 with existing voice, render profiles and chunk scheduler. `qc-layout.json` / browser `INFO` expose `cardBounds`, `captionSide`, `captionZone`, `captionBlocks`, and any `cardTransitionCut` for verification. See `references/typography-v9.md` for the full contract.

## Editorial settings (optional; Instinct chooses autonomously)
Plan beats may set `cardPlacement` / `cardY` and `typographyStyle`, plus the existing timed `emphasisWords` / `focusWord`. Presets:
| Preset | Body | Arabic emphasized word |
|---|---|---|
| cinematic | Cairo 700 | Aref Ruqaa 700, 1.30×, accent |
| editorial | Cairo 600 | Cairo 900, 1.20×, accent |
| quiet | Cairo 600 | Noto Naskh Arabic Bold, 1.22×, same ink, calm reveal |
| statement | Cairo 800 | Noto Kufi Arabic Bold, 1.40×, accent |

## Display caption treatment (two tiers, gold, kashida)

A scene may set `"captionTreatment": "display"` (Director passes it through from the plan beat; `director.py` validates the value). The flat single-ink caption is then replaced by the treatment the reference reel uses:

- **Two tiers, always.** The lead-in words print small and plain in Naskh, white, tight above the display line.
- **Display tier.** The last line of the caption group prints in the calligraphic Ruqaa face, filled with a warm amber-to-gold gradient (lighter at the top of the letters, deeper at the bottom) and a soft glow. On a cream page the ramp switches to a deeper amber-bronze and a tighter glow so it stays legible on paper.
- **Kashida stretch.** The phrase is stretched with tatweel (`U+0640`) inserted between joining letters, and the size grows up to 168 px, until it spans the frame width.
- **Resolve-in motion.** The display line arrives from soft blur to sharp with a small scale settle (1.05 to 1.0). Nothing slides in from the side.
- **Placement.** Upper middle over a world or infographic page. Over a full-frame speaker the display line is placed under the measured chin from `head.json` (never on the face) and the stretched line keeps a margin from both frame edges.

## V10.3 caption focus, bottom-anchored backdrop and infographic compositions

Three changes to the caption and infographic layers, driven by the scene the Director already compiles:

- **One ink per caption line.** `drawAdaptive` measures the line's whole envelope once and picks a single ink for it, so a line can never mix cream and near-black words. The palette's accent still wins on the portrait style where it is legible on the page colour.
- **Bottom-anchored caption backdrop.** In full-frame scenes the darkening is anchored at the bottom edge and rises only as far as the caption band needs (never above 62% of the frame height) and never past the measured head position from `head.json`. It is the caption backdrop, not filler for the frame.
- **Infographic compositions.** An infographic beat may name its own composition with `"infographic": "multiply" | "months" | "referent"` (default `ruler`, the previous single composition). Each composition draws only what its own sentence says. `multiply` weighs the same deed twice, three dots against nine with the multiplier beside the heavier pan. `months` names one month twice, `شهر حرام` giving way to a larger `شهر عظيم`. `referent` follows a pronoun to what it refers to: `فيهن` in a tag, a leader to `الأشهر الحرم`, and the attribution underneath. Labels sit under their own mark and stay clear of the caption band and the wave rule. Each fills the page and takes its colours from the scene palette. `director.py` validates the key and writes it to the scene; an unknown value fails the compile.

Typography style is already per beat (`typographyStyle`: `cinematic`, `editorial`, `quiet`, `statement`), so the type can vary scene to scene inside one reel.

## Tests
```bash
python3 -m unittest discover -s tests -p 'test_*.py'
python3 -m unittest tests.test_pipeline_v91 -v
node tests/test_typography_v9.mjs
node tests/test_editorial_portrait_v102.mjs
python3 -m unittest tests.test_visual_styles_v102 tests.test_palette_from_video_v102 -v
python3 tests/test_world_geometry.py
# Real-browser card test (automatically skips only if browser launch is unavailable):
python3 tests/test_card_browser_v9.py -v
```
The JS test records the actual plain/composite card drawing commands and checks expected free-band centers independently, including top and bottom cards to 2 logical pixels, ties, crop changes, safe margins, small bands, fallback and font choices. It is not a pixel-render proof. The optional real-browser test exercises the actual engine, stale V9 lock, font loading and final 1080×1920 frames.

## Assumptions and limits
- “Empty space” for a card means the full-width vertical space not occupied by its opaque frame/colored backing, intersected with the existing reel safe interval (normally y=238..1590, y=262..1590 when source credit exists; existing `safe:false` behavior retained). Soft decorative shadows are not opaque obstacles; captions and scrim are clipped to the band. Composites may contain a 3D background in that space; inspect the actual scene for readability.
- Placement is deterministic and fixed per scene; no pixel detector is needed for cards whose drawing geometry is known. Unspecified placement on an existing scene is the original bottom geometry; new compile defaults alternate bottom/top. Narrow center-card free bands shrink text and raise a review warning rather than overlap the card.
- The center is the measured layout block (font metrics and line spacing, not an optical centroid of colored pixels). Outdoor/full/prop negative-space sampling and face protection remain heuristic and require review.
- For safety we only change incompatible card-boundary visual transitions, as described above. All speech and timing remain intact.
- No new model, GPU or network font download. Both Noto fonts are local OFL assets. See `licenses/`.
- The browser available in this build environment cannot launch; real Chromium render/performance is not verified here. See `V9-TEST-REPORT.md` for tested scope.


## V10 Arabic kinetic typography update

- Adaptive captions no longer draw the `LocalScrim` rectangle/feathered backing. The typography layer is clipped to its measured safe zone and uses palette-aware foreground colors, font hierarchy and per-word reveal instead of a caption backplate.
- Arabic emphasis uses the existing Director-authored `emphasisWords` indices; emphasized words receive a larger display face and accent treatment. Do not infer emphasis from transcript uncertainty or alter the transcript.
- Typography presets intentionally vary Cairo, Kufi, Naskh and Ruqaa roles while retaining exact transcript words, Arabic shaping and RTL layout.
- Contrast is no longer guaranteed by a backing scrim. Review busy/bright footage carefully; choose a safer scene palette or composition when text is not legible rather than reintroducing LocalScrim.

## Pixel-aware caption contrast

- Adaptive and legacy caption ink is selected from the actual composited pixels beneath each word, using local luminance quantiles rather than an assumed scene/background colour.
