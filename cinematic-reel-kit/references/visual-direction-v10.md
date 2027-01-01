# V10 semantic multi-style visual direction

V10 adds a style vocabulary to the existing official Director and renderer. It is not a second pipeline and does not replace the V9.2 policy, transcript, source, proof, typography, QC, or render gates.

## Styles

- `cinematic_3d`: inherited cinematic world/prop language. **Removed in V11**: the style is now called `footage` and the old name is rejected as unknown.
- `editorial_motion`: cream/red/burgundy editorial compositions, circular portrait framing, kinetic typography support, rules, dots, linework and measured camera accents.
- `infographic_motion`: data, comparison, sequence, ruler, wave and diagram-led visual explanation.
- `speaker_focus`: source-video-led framing; existing full/card/cutout safety checks still apply.
- `hybrid`: a deliberate combination, rendered as a lightweight editorial overlay with the selected existing scene foundation.
- `editorial_portrait` (V10.2): the speaker's real prepared cutout clipped into a filled accent disc, with measured ticks on that disc's own circumference and a two-tier caption. It requires footage `cutout`; the offline selector never chooses it.

## Direction contract

Each Director beat may specify `visualStyle`. If omitted, the offline selector scores transparent lexical/context signals and chooses conservatively. The offline selector is a deterministic heuristic, not a semantic model or emotion detector. The host semantic Director may author `visualStyle` explicitly after interpreting the complete spoken context. Editorial Motion is not a default and is not forced on neutral beats. Style selection may consider meaning, mood, pacing, purpose and continuity; scores and reason are written to `director-decisions.json`, `project.json.visualDirection`, and `director-audit.json`.

## V10.2 editorial portrait (`editorial_portrait`)

One graphic idea, and every mark on it wraps something real:

- **Circular portrait, head only.** The prepared RGBA cutout from `prep_footage.py --cutout --color --clean` is drawn over a filled accent disc, clipped to a full circle for the head and left open below the neck, so the shoulders and chest come out of the disc instead of being cut by it. The disc is the portrait's backing, not decoration. Radius is 0.42 × frame width and it reaches 0.20 × radius above the head. The disc is always whole: it and every tick on its circumference stay inside the canvas, with the ticks' own reach included in the clamp. The face does not have to sit at the disc's centre - a speaker framed hard to one side leans inside the disc instead of pushing it off the frame. The portrait itself is shifted by `portraitPlacement` so the source frame's own border falls outside the canvas: the body is cut by the screen edge, never by a straight line inside it. The neck line is measured from the head: `headTop + 1.3 × head width`.
- **Colour and a clean edge.** The portrait shows the real speaker in colour and with a solid silhouette: `--clean` keeps every substantial blob next to the person (the mic and the arm come with him), closes the notches inside the body, erodes the background fringe the matting model leaves, and feathers the boundary, at a higher matting resolution (1088 px wide instead of 720). The placement shift keeps the source video's own border outside the canvas, so the body is cut by the screen edge. As a fallback, the source video's own border is faded out too (`common.cutout_edge_ramp`): if a frame still shows the footage edge inside the canvas, the body dissolves into the page instead of ending in a dead-straight line. `compile` refuses the style when the prepared cutout is luminance-only (`cutout-meta.json` `color`) or was not cleaned (`clean`), so a ghosting or ragged mask cannot ship. Monochrome stays an explicit choice: `portraitMono:true` on a scene (or `portraitMono` on the project) applies a grey filter at draw time.
- **Measured ticks.** 72 ticks on the disc's own circumference, one every 5°, every sixth major. Two fixed lengths (20 px, 38 px) and two widths (3, 5); they start 6 px outside the edge. Regular by construction, not scattered, and drawn **behind the speaker**: they are visible against the page and the disc, never across his body.
- **Two-tier caption.** Inside each caption group the last line is the sentence: 1.42× size, weight 900, palette accent. Lines above it are the lead-in: 0.58× size, weight 400, ink. Only size, weight and colour change; the spoken words, their order and their timings are untouched.
- **Caption band.** The band stops above the disc and its ticks (`portrait_zone()` in `scripts/visual_styles_v10.py`, written to the scene at compile time).
- **Palette only.** The disc, the ticks and the accent sentence take `accent`, `cream` and `ink` from the scene palette. `engine/editorial-portrait.js` contains no colour literal. `scripts/palette_from_video.py` samples the source's own colours so the palette can come from the video: `brand.py PROJECT --colors "$(palette_from_video.py PROJECT --json | jq -r .colors)"`.
- **No empty shape.** The style draws no free-floating circle, rectangle, arc, dot or ruler, no top rail and no ghost word behind the speaker. The editorial-motion ornament layer is not drawn for this style.

Compilation: a beat selects it explicitly with `"visualStyle":"editorial_portrait"` and `"footage":"cutout"`. `compile` writes `headTop` and the measured `captionZone` above the disc, and `audit` rejects the style on a scene that has lost its cutout. Scene `INFO` warns the same way. A scene whose prepared masks are missing is repaired to `card` by QC and then fails the audit, which is deliberate: the style cannot be claimed without the real mask.

Tests: `node tests/test_editorial_portrait_v102.mjs` (geometry, ticks, mask, palette use, no ornament layer, engine contract) and `python3 -m unittest tests.test_visual_styles_v102` (registration, conservative selector, compile/audit, rejection without cutout, existing styles unchanged).

## Rendering

The new engine layer is Canvas 2D only and adds no GPU, Blender, generative video, or additional runtime dependency. Existing footage, 3D, transitions, captions, Arabic typography, and output quality settings remain in the renderer. The V10 ornaments are composited as a scene layer and are not a replacement for the source or cinematic engine. CPU/memory profiles remain governed by the existing renderer.

## Validation

Director audit rejects unknown styles. Official Director proof binds the V10 compiler, guard, audit and project baseline. Pipeline validation rejects missing/failed V10 style audit. Existing V9.2 projects without V10 metadata retain legacy rendering behavior (`cinematic_3d` is the reporting fallback); projects must be recompiled under the current policy before final render, as with all policy revisions.
