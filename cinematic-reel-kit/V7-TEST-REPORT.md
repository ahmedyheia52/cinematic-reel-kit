# Cinematic Reel Kit V7 — verification report

## Scope
- All 75 current stock IDs have world mode. The original 10 bespoke V4 worlds are still used. The 65 remaining animated subjects have continuous depth environments, with per-subject profiles and specific set details, rather than a universal background or one floating pedestal. Most legacy hero shapes are reused; this is not a photorealistic remesh of each asset.
- Removed the actual hand builder and replaced all three subjects with prayer_window, sand_hourglass and shared_arch. Old project aliases migrate to those replacements. Source video itself is left intact.
- Added eight scene grades and stable brand-aware caption/text/background selection. Real source footage is not recolored. Contrast scrim follows measured text bounding bands. Non-symbolic establishing shots remain available.
- Existing V5 independent-ASR consensus and V6 cuts, footage/compositing, audit, and local B-roll support remain.

## Verified
- 29 Python regression tests pass, including alias migration, 75-ID catalogue consistency, automatic world and grade selection, preserved transcript order, source timeline and supplied brand preservation.
- Three.js CPU geometry: all 75 worlds built and sampled at three times, seek repeat matched, finite geometry/camera values, all 16 camera presets applied/restored. All 65 new world sets exist, and flagged miniature bases are absent.
- Color: 576 combinations of grade, brand palette, background mode, text role and explicit colors satisfy the contrast guard (>=4.5:1 for the full-opacity foreground against theoretical scrim composites). Measured ink-band layout is checked. This is not a measured pixel contrast test on animated WebGL frames.
- Previous V6 mocked Canvas test passed for 18 transitions, overlays, two composite layouts, speaker shots and word motions. Python compilation and JavaScript syntax checks passed.
- Six representative geometry exports reviewed in Blender, using an approximate material/light translation. No source speech, text composition, browser textures, fog, antialiasing or final video grading was verified by Blender.

## Boundaries
Actual browser preview was attempted and failed because neither the system Chromium wrapper nor Playwright's Chromium executable was usable in this environment. Full WebGL render/contact sheets and pixel-level transition/caption inspection remain to be run where Chromium/WebGL2 is installed. No actual speech models or new source talking clip were provided/tested here; earlier ASR integration tests used synthetic data. No stock B-roll clips were added. This is a release of the updated code/skill, not a finished talking-video reel.

Run: python scripts/preview_props.py --output gallery --samples 2
Then inspect actual frames and review the reel as specified in SKILL.md.
