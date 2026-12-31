# V4 — directing a reel from a single talking clip

The assistant using the skill is the **semantic director**, not the user and not a fixed keyword template. The Python compiler turns the director's decisions into deterministic source-time scenes. The optional offline fallback uses timing and broad themes only. It cannot understand the story, reliably infer intent from voice, invent new 3D models, or visually review its own result.

## Autonomous workflow

1. Inspect, initialize without keep ranges, transcribe/verify, prepare footage (see SKILL.md).
2. Run `python3 scripts/director.py PROJECT analyze`. Read `analysis.json` completely. Phrase ranges are suggestions. Word indices are zero-based; exclusive ends. Quiet intervals and RMS help locate natural editorial breaks, not diagnose emotion.
3. Design a complete arc in speech order. Choose a visual only if it carries the meaning. The speaker establishes trust; symbols can clarify ideas and return to the speaker. Choose a consistent aesthetic but different compositions. Do not manufacture a hook by moving later words.
4. Write `director-plan.json`. Compile with the safe footage ceiling (`card`, `full`, `cutout`). Check `director-decisions.json`, `director-audit.json`, scene and transition sheets. Revise yourself. The user need not select anything.

## Plan example (illustrative only: index counts must match the actual transcript)

```json
{
  "version": 3,
  "palette": "faith",
  "beats": [
    {"start":0,"end":7,"footage":"card","mood":"reflection","focusWord":4,"transition":"hard_cut","reason":"Establish the person and premise"},
    {"start":7,"end":18,"prop":"tree_storm","mood":"tension","camera":"wide","lighting":"low_key","cueWord":10,"focusWord":13,"textMotion":"weight_drop","cameraMoves":[{"word":14,"to":"detail"}],"transition":"hard_cut","reason":"One visual metaphor for hardship, then a closer view"},
    {"start":18,"end":25,"prop":"sunrise_hope","mood":"hope","camera":"pull","lighting":"hope","transition":"light_reveal","transitionDuration":0.55,"focusWord":21,"textMotion":"light_sweep","reason":"The meaning changes from hardship to hope"},
    {"start":25,"end":32,"footage":"card","mood":"prayer","transition":"soft_dissolve","transitionDuration":0.38,"reason":"Return to speaker for the closing thought"}
  ]
}
```

For V6 optional layers, local B-roll, footage auto mode, camera and transition options, read director-v6.md. The following is the core indexed plan schema. V9 adds optional `captionBreaks`: absolute indices at which a new caption phrase starts, and `emphasisWords`: absolute word indices chosen from the reviewed speech. Optional beat fields `cardPlacement` (top/middle/bottom), `cardY` (destination top in logical pixels), and `typographyStyle` (cinematic/editorial/quiet/statement) let the host direct the look; defaults are automatic. See typography-v9.md. Exactly cover every word once in ascending order, without gaps. Each beat is >=0.9s; prefer 2–7s, occasionally longer where a visual action needs time. Each has exactly one of `prop` (stock ID), `footage` (card/full/cutout), or `textOnly:true`. No invented caption text or timings allowed in the plan. The exact transcript is the source of captions, not the plan. `focusWord` and `cueWord` must belong to that beat. `cameraMoves` contains absolute word indices and target shots; the same prop instance continues animating. Palette names: faith, earth, night, editorial, documentary (existing supplied palette wins); V7 picks a compatible scene grade automatically. Moods: reflection, tension, hope, story, prayer, emphasis, neutral. A reason is a short editorial rationale, not displayed on screen.

`python3 scripts/director.py PROJECT compile --plan director-plan.json --footage card`

`python3 scripts/director.py PROJECT audit`

## 12 cuts and visual transitions

| ID | When useful |
|---|---|
| hard_cut | New idea, confident punctuation, speaker reaction. Direct cut. |
| match_cut | Choose visually corresponding compositions yourself; direct graphic cut, not an automatic image match or morph. |
| soft_dissolve | Reflection, slower passing time. |
| dip_black | Deliberate break, not a routine cut. |
| dip_color | Short passage through a muted colour. |
| light_reveal | Relief, renewal, change in tone. |
| foreground_wipe | Dark foreground-shaped wipe; 2D mask, not generated 3D geometry. |
| zoom_blur | Rare urgent emphasis, avoid for quiet speech. |
| pass_through | Layered zoom approximation, not a true geometry fly-through. |
| soft_focus | Quiet change of attention. |
| slide_up | Deliberate direction switch. |
| slide_left | Deliberate direction switch. |

Explicit transitions are scene entrance transitions. Default durations vary, configurable with `transitionDuration` 0–1.2s; hard/match cuts are zero. Adjacent scene windows are capped to avoid overlap. Visual buffers are composited separately from the caption/brand layer, so dialogue captions are not duplicated or smeared by edits. The same source audio continues under both outgoing and incoming visuals, supporting continuous-voice B-roll cuts without cutting/moving the dialogue. No arbitrary audio J/L trim or separate audio-track timeline is implemented.

## 10 camera choices, 5 lighting styles, 15 caption motions

**Camera:** wide, medium, detail, hero, overhead, locked, push, pull, arc, reveal. These add real Three.js camera transforms to each prop's authored animation. Locked removes added shot motion, not original in-scene animation. Footage uses conservative existing image crops; it does not create a new viewpoint of a real person.

**Lighting:** natural, low_key, hope, soft, silhouette. Lighting and shot can change from scene to scene; select based on meaning and visibility.

**Caption motion:** classic, still, fade, fade_up, focus_in, weight_drop, scale_hit, soft_shake, light_sweep, word_hold, ink_reveal, mask_wipe, breath, float_in, phrase_replace. Whole Arabic words remain shaped as units; semantic emphasis should target the actual spoken word, not animate every syllable. Keep text legible and do not layer duplicate subtitles. Grouping is automatic and audited; the oracle is still the accuracy of the transcript.

## Review gates

- `audit` confirms all timed tokens are in order and original source edit range is complete. It does NOT prove ASR accuracy, religious correctness, aesthetic merit or human-audible word timing.
- `render.py PROJECT check --motion` writes `qc-layout.json` and contact sheet; `transitions` writes 5 samples per transition. Inspect every row. Fix visually, even if machine warnings are clean.
- `preview` makes 540×960 draft MP4; `final` renders 1080×1920 and verifies exact frame count. Draft lighting may differ in shadows; final is authoritative.
- Keep original dialogue throughout; original audio may contain background music until successfully isolated. No new music or SFX by default. Review the processed sound, especially if isolated.
- Offline CLI: `python3 scripts/make_reel.py VIDEO PROJECT --words words.json --workers auto`. Requires setup, uses conservative footage treatment, requires a new directory. Add `--plan FILE` for a host-authored indexed plan, `--srt FILE` for supplied subtitles. Offline fallback is not a semantic AI and its contact sheets require visual review.


V7 compiler selects world variants automatically for every current stock ID. See worlds-v7.md and scenes.md. The semantic plan schema and source preservation remain unchanged.
