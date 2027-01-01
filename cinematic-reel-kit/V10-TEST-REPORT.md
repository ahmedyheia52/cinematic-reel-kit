# Cinematic Reel Kit V10 — implementation and verification report

## Source integrity

- Authoritative base: `cinematic-reel-kit-v9.2.zip` supplied with this task.
- Reference motion source: supplied 37.67-second vertical MP4 (512×910, 30 fps).
- V9.2 archive contained 113 files (excluding the root directory entry). All 113 paths remain in V10; no original file path was removed.
- V10 adds the semantic style selector, Canvas 2D editorial motion layer, V10 reference documentation, and V10 tests/report.
- The supplied V9.2 ZIP contained no `.git` directory or Git metadata, so there were no Git-related files to preserve.
- Existing models, vendor assets, licenses, policy documents, pipeline scripts, test files and original version reports are retained.

## Implemented

- Added the five-style vocabulary: `cinematic_3d`, `editorial_motion`, `infographic_motion`, `speaker_focus`, and `hybrid`.
- Integrated style selection into the existing Director compiler. Host-authored `visualStyle` choices are validated; otherwise an explainable deterministic lexical/context heuristic is used. The heuristic is not an LLM and does not claim emotion recognition.
- Editorial Motion is contextual and is not the default. Weak/neutral evidence stays with the existing cinematic 3D anchor.
- Added Canvas 2D editorial elements: cream/red/burgundy accents, circular frames, tick/ruler graphics, animated dots, wave/measurement graphics, focus brackets and hybrid overlays.
- Existing scene/footage foundation, 3D engine, source binding, exact transcript captions, typography and transition renderer remain in place.
- Director decisions, reasons and score evidence are written to `director-decisions.json` and `project.json.visualDirection`; the Director audit reports per-style counts and rejects unknown style values.
- Pipeline Guard binds the new Director/guard revisions and rejects a missing or failed V10 style audit. V9.2 policy acknowledgement is revised to V10 and requires a fresh acknowledgement after reading the updated required documents.
- Legacy scenes without V10 style metadata use `cinematic_3d` as their reporting fallback; old projects still need current policy acknowledgement and official recompilation before final rendering, consistent with the existing policy.

## Test results

### Python

- `python -m compileall -q scripts tests`: passed.
- `python -m unittest discover -s tests -p 'test_*.py' -q`: **79 tests run; 78 passed; 1 skipped; 0 failed**.
- The skipped browser test is the inherited V9 card browser test. Its own reason is: host blocks local browser navigation; no pixel render verified.
- New V10 tests cover contextual/non-default editorial selection, infographic and speaker-focus cues, host-selected hybrid, explainable scores, explicit Director style compilation, and Director style audit.

### JavaScript

- Targeted existing and V10 suite: **8 tests passed, 0 failed** across color, compositor, editorial motion, memory, profiles and typography test modules.
- `node --check engine/engine.js`: passed.
- `tests/world_geometry.mjs` is not a standalone test: it expects the isolated fixture prepared by `tests/test_world_geometry.py`. Running it directly via a broad `node --test tests/*.mjs` glob fails because that fixture is not present in `tests/`.

### 3D geometry / browser / render

- `python tests/test_world_geometry.py`: completed successfully in one run; all **75 stock worlds** passed CPU geometry/pose/seek determinism and camera-preset checks. It does not perform WebGL rendering.
- A later repeat of the same 75-world test exceeded the 120-second command limit while iterating the world catalogue. Treat the geometry suite as passed once but repeat-run timing as unstable in this environment.
- `python tests/test_card_browser_v9.py`: **1 skipped**, with the inherited host navigation restriction.
- Existing Python render tests passed, including FFmpeg fractional-rate/corruption and CPU-budget checks. These are unit/integration tests, not a full reel render.
- Chromium is installed, but a real browser pixel render of the complete V10 project was not verified. No production pipeline was run and no final MP4 was generated.

## Policy and pipeline checks

- Existing policy-gate unit tests all passed as part of the Python suite.
- Existing Director proof, pipeline provenance, exact transcript and manual alignment tests passed.
- New style audit integration test compiled a Director scene explicitly as Editorial Motion and confirmed the style count in the Director audit.
- No test claims that a policy self-attestation proves a person/agent read or understood the policy; the original repository's trust-boundary limitation remains.

## Limitations / not verified

- The built-in offline style selector is deterministic lexical/context scoring, not a semantic language model. Instinct's semantic Director can explicitly author style choices; that host-side semantic behavior was not executable in this environment.
- The supplied video was used as a visual reference (cream/red/burgundy, circular portrait treatment, kinetic Arabic editorial typography, rulers, dots, waves and measurement graphics), not as a frame-by-frame template.
- A complete real Chromium render and full production pipeline on the exact target 2-core/2-GB Instinct host were not run. Memory/performance on that target remains to be confirmed by the host.
- No silent render-quality downgrade was introduced; existing render profiles and quality settings remain authoritative.


## Follow-up typography update (2027-01-01)

- Removed the adaptive renderer's `LocalScrim` implementation and call. Adaptive word captions now render directly over the scene, with the measured safe-zone clip retained.
- Expanded font hierarchy and scale contrast across the existing typography presets using Cairo, Kufi, Naskh and Ruqaa. Director-provided emphasis word indices remain the source of word-level emphasis; transcript content is unchanged.
- Added a caution: without a scrim, foreground contrast is palette-dependent and must be visually reviewed on bright/busy footage. No blanket 4.5:1 guarantee is claimed for arbitrary moving footage.
- This follow-up is part of V10; it does not create V11.
- Follow-up verification after this change: `node --check engine/engine.js` passed; typography, editorial-motion, color, compositor, render-profile and memory JavaScript tests passed; Python compileall passed; Python unittest discovery ran 79 tests (78 passed, 1 skipped, 0 failed). The skipped browser test retains its host-navigation restriction. The color test's contrast assertion applies to its existing theoretical-scrim helper, not to the newly scrim-free adaptive typography renderer.

## V10 update — pixel-aware typography ink (2027-01-01)

- Added `pixelContrastColor()` to select caption ink from sampled luminance values in the actual composited pixels under each word's text box. Sampling uses local low/high luminance quantiles and chooses the candidate with the strongest worst-case contrast.
- Wired the sampler into both adaptive word typography and legacy caption word rendering. It reads the current render canvas immediately before each word is drawn; no assumed scene/background colour is used for the ink decision.
- Added dark-pixel, bright-pixel, and mid-tone synthetic tests.
- Verification: Python focused suite — 43 passed. Python full suite — 78 passed, 1 skipped. Six JavaScript suites passed, including the pixel-colour tests. `node --check` passed for `engine/engine.js` and `engine/editing/color.js`.
- `tests/world_geometry.mjs` was not counted as passed: its relative import `./core3d.js` resolves to a missing `tests/core3d.js` path in this repository layout. No browser pixel-render test was performed; these checks validate the sampling/selection logic and integration syntax, not a rendered-video visual review.
