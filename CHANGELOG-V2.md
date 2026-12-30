# V2 — symbolic cinematic scenes

## What changed

- All 75 registered props retained (25 original, 50 story scenes).
- Procedural natural surfaces, soft shadows, filmic tone mapping and alternate draft/classic modes.
- New geometry and animation helpers for organic trees (thousands of leaves), roots, terrain,
  plants, candles, hands, books, boats, waves, heart and mountain scenes.
- Story animations adapt to scene length while preserving explicit source-time cues.
- Framing considers text and motion; calmer transitions, deterministic seek/grain and bounded scene caching.
- Browser selection and WebGL preflight, cut-aware source timing, validated project intervals,
  a motion-check contact sheet, configurable renderer workers and single-pass video encoding.
- New preview-only setup and standalone props gallery; expanded scene documentation.

## Validation

The shipped gallery was generated from the bundled Three.js engine, in cinematic mode,
with 75 registered props, two 1080×1920 frames per prop and a cover. No page errors
were reported; the deterministic seek comparison was 0.0 mean pixel difference.
See `assets/v2-gallery/result.json` and the contact sheets.

This is a local archive update, not a GitHub push. The new geometry remains stylized
procedural 3D, not photorealistic asset scans. Runtime varies by browser, hardware and
scene complexity. The speech model, voice isolation, person segmentation and laptop
video workflow have not been end-to-end tested against a new talking clip in this update.
Existing bundled models, fonts, attributions and licences are retained.

A three-second silent tree demo also passed the actual render.py check --motion
and final commands at 1080×1920, 12 fps, 36 H.264 frames, with AAC and a verified
3.000-second container duration. Lower demo FPS was selected to keep the test small;
normal project FPS is not changed.
