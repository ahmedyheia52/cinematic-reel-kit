# Cinematic Reel Kit V9

A skill for turning a talking clip into a vertical 1080×1920 reel with synchronized captions, 3D scenes, and voice-first editing. Built originally by **Sharief Abdelmonem · AI Integration Coach** (#ai_with_sharief).

## V9 changes

- Card captions use the real card frame geometry instead of a fixed caption band. The layout chooses the larger free safe-zone area above or below the card, centers the measured text block in it, and clips the caption layer to that area.
- Card placement can be top, middle, or bottom. New compiled scenes alternate top and bottom unless the plan specifies placement. Existing V9 scenes keep their prior card position.
- Arabic typography includes four selectable font families: Cairo, Aref Ruqaa, Noto Naskh Arabic, and Noto Kufi Arabic. All four are bundled locally; the two Noto fonts include their OFL license. Layout and render caches are invalidated when relevant inputs change.

## Run

From the repository root, enter the skill directory:

```bash
cd cinematic-reel-kit
```

Set up dependencies on first install, or when they are missing:

```bash
python3 scripts/setup.py
```

Run the automatic pipeline:

```bash
REELKIT_RUNTIME=instinct python3 scripts/make_reel.py VIDEO PROJECT
```

For an existing prepared project, compile or refresh its typography and render it:

```bash
python3 scripts/director.py PROJECT compile --plan director-plan.json --footage auto
python3 scripts/render.py PROJECT typography
python3 scripts/render.py PROJECT check --motion --repair-layout --with-transitions
python3 scripts/render.py PROJECT final PROJECT/reel.mp4 --workers auto
```

## Tests

From `cinematic-reel-kit/`:

```bash
python3 -m unittest discover -s tests -p 'test_*.py'
node tests/test_typography_v9.mjs
python3 tests/test_world_geometry.py
python3 tests/test_card_browser_v9.py -v
```

The browser test skips if a browser cannot launch; it is not a pixel-render proof. See [the V9 test report](cinematic-reel-kit/V9-TEST-REPORT.md) and [typography notes](cinematic-reel-kit/references/typography-v9.md).

Bundled font files are in [vendor/fonts](cinematic-reel-kit/vendor/fonts/), with licenses in [licenses](cinematic-reel-kit/licenses/). The full skill instructions are in [SKILL.md](cinematic-reel-kit/SKILL.md).
