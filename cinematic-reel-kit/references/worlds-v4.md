# V4 production and quality gates
The user still only supplies a 60–120 second talking clip and asks for a reel. The host assistant remains the director; no new user choices or manual timeline work.

- Read the story, not isolated keywords. One strong world may continue through multiple caption groups. Use a wide shot to establish it, then a detail or camera move only when motivated.
- New world mode fills the portrait camera instead of scaling a miniature model below the text. Captions are modest and contained in shaded top/bottom regions. The compiler automatically sets the visual mode for the ten supported illustrations.
- Existing props/cameras/transitions, exact caption words, source timing and no-added-music default remain intact.
- The V4 world module is original procedural geometry and locally generated materials. It is not a photorealistic asset library. Do not imply that successful mesh construction guarantees artistic quality.
- Compare the preview on the real project: check for framing, dark unreadable details, geometry overlap, visual repetition and excessive zoom. If a world shot looks wrong, choose another camera; use visual:"prop" or the speaker if needed. No user intervention is required.
- CPU regression test: from kit root run `python tests/test_world_geometry.py` with Node installed. It validates deterministic Three.js mesh and camera poses without a graphics renderer. `--export DIRECTORY` exports mesh/camera JSON snapshots for offline review, not a final render.
- Actual WebGL gallery: `python scripts/preview_props.py --only tree_storm seed_grow tunnel_light candle_hope sunrise_hope ark_storm parting_sea ancient_cave heart_heal ancient_well --samples 3 --seek-test`. Add `--legacy` for comparison. Run this in a working Chromium/WebGL2 environment; the preview-only setup is available via setup.py.
- Full reel: follow SKILL.md (meaning-driven plan, compile, audit, actual render check and transitions review). A successful CPU mesh test must never be called a browser render or full reel test.

Optional Blender geometry-only snapshot review (requires Blender, not needed for the reel workflow): after exporting geometry, run `blender -b --python scripts/inspect_world_blender.py -- EXPORT_DIRECTORY PREVIEW_DIRECTORY tree_storm seed_grow`. The Blender snapshot uses approximate procedural materials and light translation and does not show WebGL texture maps, fog, particle effects, caption masks or final compositing.
