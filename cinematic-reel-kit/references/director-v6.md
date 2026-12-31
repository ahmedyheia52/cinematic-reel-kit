# V6 Autonomous Cinematic Director

V6 extends, not replaces, the V5 speech and 75-prop catalogue. The host AI is
the semantic director. It reads the exact talk, sees prepared frames and
review sheets, and authors a word-indexed plan. The standalone script is a
deterministic offline heuristic with measurable evidence, not an LLM or emotion
recognizer. Do not claim listening, verified meaning, face expression recognition,
visual QA, or a render when these were not actually performed.

## One command / no design questionnaire

When the user says "اعمل ريل", inspect the original, preserve original audio and
frame order, run V5 ASR consensus, resolve uncertain wording when possible, and
prepare the speaker footage. Use the local assets already authorized by the user.
If none exist, do not stop or ask for stock footage; use the existing 3D library
and speaker. No music or new sound effects by default.

```bash
python3 scripts/director.py PROJECT analyze
python3 scripts/director.py PROJECT compile --plan director-plan.json --footage auto
python3 scripts/director.py PROJECT audit
python3 scripts/render.py PROJECT check --motion --repair-layout
python3 scripts/render.py PROJECT transitions
```

The host should inspect the preview and contact sheets, fix plan decisions,
recompile if needed, rerun audit and render. The automatic layout repair may
decrease caption size only in response to measured layout warnings, never
rewrite words. Remaining warnings require visual inspection. Use the existing
audio check and final render commands as in SKILL.md.

## Evidence available in analysis.json

- Original words, ASR review indices, matching provenance, phrase ranges.
- Voice pauses, RMS energy, optional approximate pitch (autocorrelation,
  low-confidence/unvoiced = null), words/second, *not* emotion labels.
- Sampled prepared frames: brightness, sharpness proxy, frame-difference motion,
  optional single face box if OpenCV detector is available. Face detection is for
  safe framing, not identifying a person. Optional cutout mask area and soft-edge
  proxy. These cannot authenticate a visual result and do not see every frame.
- B-roll metadata and supported options.
- `visual-evidence.json`, `director-decisions.json`, `director-qc.json` and
  `director-audit.json` report evidence, chosen/fallback layers, pacing, fixes,
  and exact source/caption checks.

Use meaning-led visual storytelling, not simplistic keyword literalism. The
offline planner chooses adjacent, whole-reel decisions with a memory for props,
transitions and speaker absence; avoids illustrating uncertain ASR wording,
anchors opening/end on the speaker, and adjusts visual duration/pacing to phrases.
It cannot infer meaning or emotional peaks as robustly as the host. The host
should preserve spiritual dignity; no depictions of God, prophets or angels,
no invented sacred quotation, no falsely labelled history.

## Footage ceiling and layer decisions

`--footage auto` (new default) permits full only when local measurements support
it. No automatic cutout if the real extraction was not visually checked. `card`
forces safe card; `full` is a host visual approval to allow full; `cutout` is a
host visual approval after running `prep_footage.py PROJECT --cutout` and inspecting
`cutout.jpg`. V6 checks complete prepared masks and sampled mask plausibility,
and degrades to card when unsafe or missing. A ceiling does not force every
scene into that mode: the selected beat can use card. V3/V4 plans remain accepted.

The existing `prop`, `footage`, and `textOnly` still work. New `broll` takes a
registered local ID. A normal beat has one visual; a composite is the only
approved exception: one background prop or B-roll and one speaker layer.
Use `speaker_card` with `footage:card`, or `speaker_cutout` with
`footage:cutout`. The speaker is lower in the frame; captions remain in a safe
top band. For compositing, prefer immersive worlds or visually spacious props.
Keep one narrative subject, one secondary layer and at most one subtle overlay.

Example (indices are illustrative; match the actual transcript):
```json
{
  "version": 6,
  "palette": "faith",
  "beats": [
    {"start": 0, "end": 8, "footage": "full", "speakerShot": "slow_push", "mood": "reflection", "transition": "hard_cut", "reason": "Establish speaker"},
    {"start": 8, "end": 20, "prop": "tree_storm", "footage": "card", "composite": "speaker_card", "mood": "tension", "camera": "truck_left", "lighting": "low_key", "transition": "shadow_wipe", "transitionBias": "lead", "reason": "Symbolic world and real speaker remain connected"},
    {"start": 20, "end": 32, "prop": "tunnel_light", "camera": "dolly_out", "mood": "hope", "transition": "light_reveal", "overlay": "dust", "textMotion": "quiet_reveal", "reason": "Relief from tension"}
  ]
}
```
Keep every word in order. Use follow-on cameraMoves within a continuous prop
rather than resetting the animation. Match cuts need compatible composition
or shape; don't label any two cuts as a match cut. Motion wipe requires matching
direction. Transitions must carry meaning, not decorate every word.

### New grammar (existing presets unchanged)
- Speaker digital shots: `locked`, `closer`, `slow_push`, `slow_pull`,
  `gentle_drift`. Restrained max 7.5% added zoom; no synthetic viewpoints.
- 3D camera: 10 existing presets plus `dolly_in`, `dolly_out`, `truck_left`,
  `truck_right`, `crane`, `parallax`. Camera transforms are reversible and
  relative to the authored shot; host visually checks occlusion and collision.
  Physical depth-of-field is not newly implemented by these presets.
- 18 transition types (12 legacy + `smash_cut`, `shadow_wipe`,
  `dust_reveal`, `film_burn`, `rack_focus`, `motion_wipe`).
  `transitionDirection`: left or right; `transitionBias`: lead, carry,
  balanced. Bias changes visual overlap around the scene boundary only. Audio
  is untouched, approximating the feel of J/L cuts over continuous voice;
  there is no independent multitrack audio J/L timeline.
- 5 deterministic procedural overlays: `dust`, `mist`, `light_leak`,
  `grain`, `rays`. No downloaded assets are needed for these.
- 3 new caption movements: `word_highlight`, `quiet_reveal`, `caption_hold`.
  Captions retain all original words and intact Arabic shaping. Text remains
  a safe foreground layer, not physically extruded 3D glyphs.
- Style palettes: faith, earth, night, editorial, documentary; supplied palette
  takes precedence. Styles use palette/mood/motion, not external look libraries.

## Smart Footage Library (optional)

Use `assets/footage/manifest.example.json` as schema. Actual videos are not
bundled and no downloading from external stock services is enabled. Authorized
local clips must have real tags, source and license/permission, a valid local
file, and optional start, duration (0.7–25 sec), horizontal crop focus.
The user can provide their own footage or a previously authorized library;
do not manufacture provenance or request the user to pick shots. Prepare:
```bash
python3 scripts/broll.py PROJECT --manifest /path/authorized_clips.json
```
FFmpeg writes silent portrait indexed frames with original hash and provenance
to PROJECT/broll. The original video is unchanged; incoming B-roll audio is not
used. No external downloads. The local catalogue is presented to the host
and the offline planner uses matching phrase tags, mood, duration and
repetition penalties. It does not hallucinate new assets or loop short footage
to fill long narration. Missing/short assets fall back to speaker. 
Add to a beat: `"broll": "rain_window"` (only a real ID after import). Optional
`"footage": "card", "composite": "speaker_card"` for the two-layer shot.
The full clip duration needs to cover the scene plus a .3s safety margin.

Standalone optional command:
```bash
python3 scripts/make_reel.py VIDEO PROJECT --broll-manifest clips.json --words words.json
```
With no manifest, this uses the speaker, existing worlds and generated overlays;
with no words, it uses V5 ASR as before. The standalone CLI cannot perform actual
semantic/listening/visual inspection; the host workflow is preferred.

## QC
The compiler repairs unavailable cutout masks, detectable severe full-framing
risk, missing/short B-roll, competing light leaks, repeated overlays, excessive
transition durations. The audit checks exact caption sequence, source coverage,
valid layering, prepared assets and chronological scenes. Browser INFO checks
estimated layout and transition/camera validity. `check --repair-layout` may
reduce caption font sizes for measured warnings, bounded to two attempts.
This is not a pixel-level semantic or face quality proof; inspect rendered
contact sheets, actual cutout and transitions before final. If browser/model
setup fails, accurately disclose the limitation, do not claim a rendered reel.

## Regression
`python -m unittest discover -s tests -p 'test_*.py' -v` (including all V5 ASR tests).
`node tests/test_compositor_v6.mjs` (CPU command recorder, not a pixel renderer).
`python tests/test_world_geometry.py` (CPU mesh/camera geometry).
`python tests/smoke_v3.py` when a functioning WebGL browser is installed
(actual browser transition smoke test).
