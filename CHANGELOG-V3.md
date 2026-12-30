# V3 — autonomous editorial direction

## Added

- An indexed meaning-led directing workflow for the host AI: transcript analysis, phrase and timing hints, 75-ID catalogue, strict plan compilation, full word/source-range audit, explainable editorial decisions. No separate LLM API calls; the host assistant provides semantic judgment.
- 12 transition choices with per-cut duration and bounded non-overlapping windows, visual-only composition and once-per-frame captions/branding. Match cut requires appropriate authored compositions; wipe and pass-through are compositing approximations.
- 10 editorial camera choices, in-scene word-cued camera changes, 5 lighting styles and 15 whole-word motion choices. Retains authored motion and V2 geometry/materials.
- Draft 540×960 rendering, transition contact sheet and machine-readable layout diagnostics, preserved final 1080×1920 frame count checks.
- Corrected aligned text saved to the active word file; uncertainty indices exported, including estimated SRT word times. Auditing exact transcript order is not proof of accurate ASR.
- Dialogue remains continuous and the last word no longer automatically fades; no automatic per-cut sound effects in V3. Original audio is retained by default, no added music. Isolation optional if needed.
- Autonomous Claude Skill instructions: no design questionnaire, no fabricated logo or hook, default reel and cover, laptop on request. Optional CLI runs an offline, conservative heuristic with no separate AI inference.

## Checks run during packaging

- JS parsing and Python compilation.
- Stock catalogue matches 75 IDs; all stock V2 prop assets, licences, fonts and models retained.
- Real WebGL smoke test: all 12 transitions, representative 10 camera and 5 lighting configurations, repeat-seek visually stable (mean 8-bit pixel error below 0.5 and <1% of channels differ by >10); all 39 timed test words preserved, no layout warnings. See assets/v3-gallery/smoke-test.txt. Tiny GPU/compositor round-off can prevent byte-identical JPEG output.
- Real final render: original silent Arabic illustration sample, 120 frames at 12 fps, 1080×1920, 10s; 11 timed test words exactly retained, 3 scenes, motion/transition/cover sheets reviewed. See assets/v3-gallery.
- Technical test on a five-second excerpt of a user-provided talking video: footage card to 3D, continuous source voice processed without added music, 60 frames in 540×960 draft, no layout warnings. The excerpt is not included in the release. It is not an ASR/semantic-caption test.

## Scope

No fresh speech model, cutout/voice-isolation runtime or Claude host installation was available in the build workspace. End-to-end transcription, isolated voice quality, and a full 1–2 minute production render in Claude were not tested. First-run dependencies must be installed in the target environment. The 75 models are retained from V2; V3 is principally editing and directing, not a new photorealistic asset library. Review actual Arabic and sacred text before publishing. Runtime and maximum upload size depend on the user's host. No remote push.
