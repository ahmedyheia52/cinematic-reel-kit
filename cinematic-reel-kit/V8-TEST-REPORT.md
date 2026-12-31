# V8 release verification — CPU-first rendering

## Implemented
- Physical preview profiles: instant 270x480, draft 540x960, review 720x1280. Final remains 1080x1920 / CRF 18 with the original timeline FPS. Explicit classic style is preserved; accidental draft is not used for final.
- Lower preview-only geometry detail and procedural texture sizes; lazy WebGL renderer and environment creation, per-worker browser reuse and short frame batches.
- Existing cached backgrounds, exact clamped transition-edge 3D raster reuse, and content-addressed scene-aligned encoded checkpoints. Resume after interruption; selective invalidation on unchanged-timing scene edits. No approximate/frozen animation.
- CPU affinity/quota and available-memory-aware worker budget; optional real frame benchmark report; same-quality serial retry.
- Stream-copy chunk assembly with explicit exact-duration concat manifest, approved speech mix, frame/PTS/FPS/resolution/BT.709/audio validation, atomic publication. Native FFmpeg does not replace or simplify high-quality artistic composition.
- V7 worlds, adaptive grades, editing, captions, transcription, and footage choices preserved.

## Test evidence
- Python unit discovery: 33 tests passed, including real FFmpeg encoding/mux at 1080x1920 and 30000/1001 FPS from generated dummy stills, exact PTS checks, chunk checksums/corruption detection, visual-scene dependency invalidation, CPU budget and exclusive project lock.
- CPU world geometry: 75 stock worlds, three sampled poses and deterministic seek repeat, all 16 camera presets. This is mesh/camera checking, not WebGL rasterization.
- Node.js: four physical raster profile/coordinate transforms; 18 transitions and 18 text motions with mocked Canvas operations; five effects, two composites and five speaker-shot styles; V7 contrast math 576 grade/brand/role cases.
- Python compilation and JavaScript syntax checks passed.
- Browser launch attempted: system Chromium wrapper points to absent /opt/codex/browsers/chromium; Playwright Chromium executable also absent. No true WebGL raster, actual Instinct end-to-end timings or visual fidelity comparison measured here. Run setup.py on the destination environment and inspect full-size motion/transition QC. No speedup percentage is asserted.
- Long renders still depend on CPU/RAM, true 3D scene complexity and runtime. The 2D/3D artistic compositor remains intact; only preview fidelity is lowered by default.

Install the full V8 zip as the new skill folder. Alternatively extract the smaller update zip over the existing V7 directory, preserving the included folder structure and accepting overwrite. Keep a backup. Don't delete the per-project .reelkit-render-v8 cache until final QC.
