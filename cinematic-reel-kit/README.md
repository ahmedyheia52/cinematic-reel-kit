# Cinematic Reel Kit — V9
**V9 corrected build: adaptive card placement + Arabic typography.** Product version remains V9, not V9.1. Full self-contained skill archive; Instinct can install it over its existing repo. Preserve environment configuration and review the git changes before committing.

## What changed
- Fixed the legacy V9 fixed card caption band (238–754 / center 496). A card is now drawn using the same destination rectangle used by the caption geometry. This works for simple cards and `speaker_card` composites. Source crop `auto.card` is **not** the destination.
- In a logical 1080×1920 frame, calculate the free safe vertical intervals above and below the complete framed card (including its 26px backing on plain cards). Select the larger; exact ties prefer above. Center the complete measured text block vertically within that interval and horizontally at x=540. Fit the block to the selected band and clip the entire caption layer, including scrim and reveal, to it.
- Per-scene `cardPlacement`: `top`, `middle`, `bottom`. Optional numeric `cardY` is the destination top in logical pixels and overrides placement, clamped so the frame fits. New compiled scenes alternate bottom/top by default; explicit author choices take precedence. Existing V9 scenes without placement preserve their previous lower card position; their captions are recalculated from real geometry. The card frame is stable during an adaptive scene, while video content can still zoom. Legacy non-adaptive scenes and covers retain their old framing.
- Full and prop-only scene candidate ranking/face exclusion are unchanged. The full→card safety fallback now uses real card geometry. Card transitions that move the card or would overlap the other caption band are hard-cut for safety; compatible stationary dissolves/dips remain. Non-card transitions are unchanged.
- Arabic typography adds four selectable styles (Cairo, Aref Ruqaa, Noto Naskh Arabic, Noto Kufi Arabic). Cairo and Aref Ruqaa were already bundled; the two unmodified Noto Bold fonts are newly bundled with their OFL license. Each scene chooses a coherent font/weight/spacing hierarchy. Focus can be larger **and a different family**, not just color. English focus uses Cairo; a supplied brand font takes precedence as before. No automatic alteration of speech, punctuation or diacritics.
- The selected geometry is computed once per scene, cached in `typography-layout.json`. The internal cache revision changes without changing V9's public version. Any project/crop/position/style, prepared frame, font or engine change invalidates the relevant analysis and render cache. An old/manual card caption lock is ignored if it does not match the largest actual safe band.

## Run in Instinct
Install the complete archive in the existing skill directory and run the normal autonomous pipeline (use the supplied `SKILL.md`). Keep the existing 2-CPU/2-GiB, CPU-only environment, no Blender or GPU dependency.

```bash
# First installation, or only if existing dependencies are missing:
python3 scripts/setup.py

# Normal automatic offline pipeline (the host-directed workflow is preferred):
REELKIT_RUNTIME=instinct python3 scripts/make_reel.py VIDEO PROJECT
# Optional when working on an existing prepared project:
python3 scripts/director.py PROJECT compile --plan director-plan.json --footage auto
python3 scripts/render.py PROJECT typography
python3 scripts/render.py PROJECT check --motion --repair-layout --with-transitions
python3 scripts/render.py PROJECT final PROJECT/reel.mp4 --workers auto
```

`render.py typography` forces re-analysis; check/final already do so when the cache is stale. Inspect `typography-layout.json` for the card bounds, chosen side, band dimensions and review flags. The final rendered profile remains 1080×1920 with existing voice, render profiles and chunk scheduler. `qc-layout.json` / browser `INFO` expose `cardBounds`, `captionSide`, `captionZone`, `captionBlocks`, and any `cardTransitionCut` for verification. See `references/typography-v9.md` for the full contract.

## Editorial settings (optional; Instinct chooses autonomously)
Plan beats may set `cardPlacement` / `cardY` and `typographyStyle`, plus the existing timed `emphasisWords` / `focusWord`. Presets:
| Preset | Body | Arabic emphasized word |
|---|---|---|
| cinematic | Cairo 700 | Aref Ruqaa 700, 1.30×, accent |
| editorial | Cairo 600 | Cairo 900, 1.20×, accent |
| quiet | Cairo 600 | Noto Naskh Arabic Bold, 1.22×, same ink, calm reveal |
| statement | Cairo 800 | Noto Kufi Arabic Bold, 1.40×, accent |

## Tests
```bash
python3 -m unittest discover -s tests -p 'test_*.py'
node tests/test_typography_v9.mjs
python3 tests/test_world_geometry.py
# Real-browser card test (automatically skips only if browser launch is unavailable):
python3 tests/test_card_browser_v9.py -v
```
The JS test records the actual plain/composite card drawing commands and checks expected free-band centers independently, including top and bottom cards to 2 logical pixels, ties, crop changes, safe margins, small bands, fallback and font choices. It is not a pixel-render proof. The optional real-browser test exercises the actual engine, stale V9 lock, font loading and final 1080×1920 frames.

## Assumptions and limits
- “Empty space” for a card means the full-width vertical space not occupied by its opaque frame/colored backing, intersected with the existing reel safe interval (normally y=238..1590, y=262..1590 when source credit exists; existing `safe:false` behavior retained). Soft decorative shadows are not opaque obstacles; captions and scrim are clipped to the band. Composites may contain a 3D background in that space; inspect the actual scene for readability.
- Placement is deterministic and fixed per scene; no pixel detector is needed for cards whose drawing geometry is known. Unspecified placement on an existing scene is the original bottom geometry; new compile defaults alternate bottom/top. Narrow center-card free bands shrink text and raise a review warning rather than overlap the card.
- The center is the measured layout block (font metrics and line spacing, not an optical centroid of colored pixels). Outdoor/full/prop negative-space sampling and face protection remain heuristic and require review.
- For safety we only change incompatible card-boundary visual transitions, as described above. All speech and timing remain intact.
- No new model, GPU or network font download. Both Noto fonts are local OFL assets. See `licenses/`.
- The browser available in this build environment cannot launch; real Chromium render/performance is not verified here. See `V9-TEST-REPORT.md` for tested scope.
