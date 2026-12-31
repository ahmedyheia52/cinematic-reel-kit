# V8 — cinematic CPU rendering (Instinct / no GPU)

The host assistant still receives only the source and the request to make a reel. No manual render choices are required. Preserve the V7 story worlds, footage selection, adaptive grade, captions, speech and timeline.

## Profiles
| Command | Raster | Purpose |
|---|---|---|
| final | 1080 × 1920 | Delivery: CRF 18, BT.709 limited-range H.264, AAC 192 kbps, source-sequence FPS, full shadows/cinematic detail |
| preview --profile review | 720 × 1280 | Detailed timing preview |
| preview --profile draft | 540 × 960 | Default fast preview |
| preview --profile instant | 270 × 480 | Quick pacing and blocking |

The canvas, 3D output and offscreen compositor buffers are actually smaller for previews; the logical coordinates and timings are unchanged. Preview-only tessellation/texture quality is reduced and shadows are disabled. Never publish previews as the final reel. Final with --profile draft is rejected. An old quality3d: draft setting is promoted to cinematic for final; explicitly authored classic retains its intentional aesthetic. Full-size QC remains mandatory because reduced previews are not pixel-accurate.

## Automatic CPU budgeting
python3 scripts/render.py PROJECT final reel.mp4 --workers auto
checks process affinity, cgroup CPU quota and available memory. Defaults to one or two browser workers, with fixed FFmpeg encoding settings. An explicit worker count is capped to the detected resource budget. Workers keep a browser open for contiguous chunks; the renderer lazily initializes 3D only when a 3D shot appears. The CPU uses SwiftShader for true 3D. Native FFmpeg handles video encoding, stream-copy assembly and audio mux. It does not substitute simplified FFmpeg filters for cinematic Canvas layers, Arabic text, transitions, or moving 3D worlds.

python3 scripts/render.py PROJECT benchmark --profile final measures a handful of representative 3D/non-3D frames after warm-up and records measured throughput plus the resource-based worker recommendation in render-benchmark.json. Estimate excludes encode/preparation/transition costs and is not a time guarantee. The benchmark is optional, not an extra required step.

## Recovery and targeted re-render
Render in scene-aligned chunks (up to about six seconds), with original absolute frame indices. A chapter's visual content and overlapping transition neighbors determine its cache key, plus global timeline, engine, runtime, profile and asset hashes. A changed global asset or timing invalidates all affected keys conservatively; a same-timing local edit can retain unaffected chunks. Arbitrary custom JS disables cross-run cache reuse. An exact repeated 3D pose at a clamped transition edge is reusable in-process; genuinely animated frames are not frozen.

Each completed chunk is validated for size, codec, frame count, frame rate, color metadata and duration and saved with its SHA-256 checksum under PROJECT/.reelkit-render-v8/PROFILE. An interrupted or invalid chunk is rebuilt; finished valid chunks survive. A failed concurrent worker run can retry missing chunks with one worker at the same quality. Do not delete the cache while rendering. Re-run the same final command to resume; use --no-resume for a fresh render. Once published and reviewed, remove the hidden cache directory if disk space is needed. Different preview profiles never share final chunks.

Final mux stream-copies H.264 chunks (no second video encode), attaches the already-approved mix.wav, checks the complete output, then atomically replaces the destination. Original speech sequence and duration are preserved. Reports: render-report.json and preview-report.json.

## Review
Run full-sized check --motion --repair-layout, inspect check.jpg and qc-layout.json; run transitions and inspect transitions.jpg. Inspect the final and independently review the speech. Fast previews can be used first but never replace full-size QC. A final render can still be slow on CPU; mileage depends on scene complexity, CPU and RAM. Do not reduce final resolution, shadows, texture resolution, frame count, or change source speech to meet an arbitrary time target. No GPU is required, but a working Chromium/SwiftShader runtime is required for 3D. Install with setup.py if missing.
