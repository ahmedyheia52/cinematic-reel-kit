# V10 semantic multi-style visual direction

V10 adds a style vocabulary to the existing official Director and renderer. It is not a second pipeline and does not replace the V9.2 policy, transcript, source, proof, typography, QC, or render gates.

## Styles

- `cinematic_3d`: inherited cinematic world/prop language.
- `editorial_motion`: cream/red/burgundy editorial compositions, circular portrait framing, kinetic typography support, rules, dots, linework and measured camera accents.
- `infographic_motion`: data, comparison, sequence, ruler, wave and diagram-led visual explanation.
- `speaker_focus`: source-video-led framing; existing full/card/cutout safety checks still apply.
- `hybrid`: a deliberate combination, rendered as a lightweight editorial overlay with the selected existing scene foundation.

## Direction contract

Each Director beat may specify `visualStyle`. If omitted, the offline selector scores transparent lexical/context signals and chooses conservatively. The offline selector is a deterministic heuristic, not a semantic model or emotion detector. The host semantic Director may author `visualStyle` explicitly after interpreting the complete spoken context. Editorial Motion is not a default and is not forced on neutral beats. Style selection may consider meaning, mood, pacing, purpose and continuity; scores and reason are written to `director-decisions.json`, `project.json.visualDirection`, and `director-audit.json`.

## Rendering

The new engine layer is Canvas 2D only and adds no GPU, Blender, generative video, or additional runtime dependency. Existing footage, 3D, transitions, captions, Arabic typography, and output quality settings remain in the renderer. The V10 ornaments are composited as a scene layer and are not a replacement for the source or cinematic engine. CPU/memory profiles remain governed by the existing renderer.

## Validation

Director audit rejects unknown styles. Official Director proof binds the V10 compiler, guard, audit and project baseline. Pipeline validation rejects missing/failed V10 style audit. Existing V9.2 projects without V10 metadata retain legacy rendering behavior (`cinematic_3d` is the reporting fallback); projects must be recompiled under the current policy before final render, as with all policy revisions.
