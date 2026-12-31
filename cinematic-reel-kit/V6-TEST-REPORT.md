# V6 implementation & test report

## Added
- V6 visual evidence, whole-reel memory, speech-rate/pause pacing, cautious
  auto framing, host-authored layered scene decisions, and safe quality passes.
- 18 transitions including 6 new; 16 3D camera presets including 6 new;
  18 intact-word text motions, 5 speaker shots, 5 procedural overlays and
  2 explicit compositing layouts. 75 V5/V4 prop IDs and all 10 immersive worlds
  remain. Existing V5 ASR files and multi-engine workflow are preserved.
- Local B-roll manifest, permission/provenance validation, silent FFmpeg
  normalization, indexed playback, tags and local selection, fallback on
  missing or short assets. No stock files are bundled.
- V6 plan compiler/audit; structural repair report, optional browser layout
  sizing corrections, style palettes, and word/source sequence preservation.

## Passed locally
- 26 Python unit/integration tests (17 unchanged V5 ASR comparison/timing
  tests plus 9 V6 tests). V6 tests exercise frame/pitch metrics from synthetic
  fixtures, safe mode selection, uncertain-transcript fallback, layer validation,
  cutout-to-card, exact source and caption sequence, memory, text-size repair,
  actual FFmpeg conversion of a synthetic clip + catalogue import + plan/audit,
  rejected permission and missing B-roll.
- Node CPU Canvas command-recording tests: 18 transition types, 5 procedural
  overlays, 2 composites, 5 source shots, 18 text motions, deterministic seek
  and finite geometry parameters. No actual pixel output is asserted.
- CPU Three.js regression: all 10 immersive worlds and all 75 IDs retained;
  all 16 camera presets applied/restored on each immersive world; finite
  coordinates, deterministic seek. No rasterized WebGL.
- Python compilation and JavaScript module syntax checks.

## Limitations / tests outstanding
System Chromium launcher exists but its browser executable is missing;
Playwright's downloaded headless browser is also absent. Actual browser/WebGL
frames, pixel compositor quality, caption placement in a rendered reel,
complete transitions and video encoding were not run for V6. OpenCV and
ONNX Runtime were unavailable here; actual face detector and real-person
matting were not tested. V5 speech recognition weights remain unavailable;
the 17 ASR tests use candidate fixtures, not real acoustic accuracy. A
setup/runtime with these dependencies must run the real preview and manual/host
visual review before final render. The user does not need to choose scenes.
There is no new cloud semantic model, genuine emotion classifier, true
independent J/L audio timeline, model-based physical DOF, or physically
extruded Arabic captions. The semantic host remains required for those
creative choices where applicable. No stock videos or unlicensed music were
downloaded, and no generated audio was added. Real local authorized footage
can be imported; procedural overlays and all existing 3D visuals work
without a B-roll collection.
