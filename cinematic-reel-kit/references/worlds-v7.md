# V7 — all 75 full portrait settings, hand-free subjects, scene color
V7 keeps the ten original V4 worlds, including their dedicated animated landscapes and camera logic. The other 65 stock subjects are now surrounded by actual geometry in depth: terrain, riverbanks, horizon ridges, field vegetation, weathered masonry, vaults, interiors, city streets, workbenches and other context-specific details. Their original subject-specific beats are preserved; this is an environment and material/framing upgrade, not a claim that every legacy subject mesh has been individually remeshed to photorealism. Models and sets are procedural and local.

## Three replacements (no modeled hands)
| Old project ID (migration only) | Current stock ID | Action |
|---|---|---|
| prayer_hands | prayer_window | Two wooden shutters open to warm light in a masonry window. |
| sand_time | sand_hourglass | Sand drains through a glass hourglass and accumulates below. |
| helping_hands | shared_arch | Stone voussoirs assemble and a central keystone joins the arch. |

The old IDs are not in the stock catalog/selection. The engine and compiler resolve them to the new IDs for backwards compatibility. Actual hands visible in the source speaker video are not edited out. No hand mesh builder is retained.

## Directing
- For the usual "make a reel" workflow the director picks world variants automatically. The assistant can choose an establishing shot, place, weather, object, texture or calm visual break without interpreting each word as a symbol.
- `analysis.json` exposes every `world_profiles` entry, setting, grade, detail, ground elevation and a list of suggested neutral establishing shots; the machine-readable source is `engine/world-profiles.js`.
- In religious clips favor everyday natural and historic visual contexts. Keep legacy tech subjects available for nonreligious/explicitly relevant material only. No inventions of religious text, identifiable prophets, angels or depictions of God.
- Existing manual legacy layouts are supported; `visual:"prop"` or `quality3d:"classic"` uses the compact subject implementation. Converted old hand IDs never switch back to hands.
- Full-depth geometry remains independent of the animated hero's rotation, scale and translation. For most formerly miniature story props, the round base has been removed from world mode; a continuous floor or landscape replaces it. Preserve purposeful bases on physical objects. Specific detail geometry distinguishes paths, windows, arch construction, riverbanks, tools, plants and more.
- Cues and duration scaling still come from the source timeline. All 16 editorial camera presets apply to the generated world. Do not add a transition, visual or meaning just to fill time.

## Color and caption system
- 8 related scene grades: forest, earth, dawn, amber, slate, water, night, storm. Natural world materials keep their hue; neighboring speaker or text-only shots inherit the preceding scene grade. An automatic palette mildly blends the reel base palette into the selected grade; it is stable across frames.
- `paletteMode:"auto_scene"` uses automatic scene harmonization; `paletteMode:"brand"` preserves the supplied brand palette. Existing nonempty manual palettes are locked by default. Fix unsafe foreground contrast even when a brand accent was supplied; a brand can remain in the visual design without forcing unreadable type.
- Text, emphasis, pills and scene-colored speaker borders are selected together. Caption protection uses the actual measured line ink boxes including motion margin. A local feathered scrim provides theoretical contrast of at least 4.5:1 for the full-opacity foreground on arbitrary underlying bright or dark pixels. This is a mathematical design guard, not a claim of measured pixel contrast through every animated/antialiased edge.
- Real speaker footage isn't hue-tinted; the scene grade governs background, frame, accents, procedural materials and decorations. No visual auto-color flicker. Verify Arabic text clarity and crop on actual render contact sheets.

## Testing
`python tests/test_world_geometry.py` constructs all 75 worlds and samples three timestamps; it checks finite geometry, deterministic repeated seeks and applies/restores all 16 camera presets. A CPU-only geometry check is not browser WebGL verification. For actual rendered previews run `python scripts/preview_props.py --output gallery --samples 2` in a working local Chromium/WebGL2 setup. `node tests/test_color_v7.mjs` verifies the mathematical contrast guard and ink-band construction; `python -m unittest discover -s tests -p 'test_*.py' -v` checks compilation, compatibility and existing ASR/visual director logic.
