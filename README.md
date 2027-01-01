# Cinematic Reel Kit V10.2

V10.2 adds the `editorial_portrait` visual style: the speaker's real cutout masked into a filled accent disc with measured ticks on its circumference, a two-tier caption and a palette taken from the reel or from the video itself. See the skill [README](cinematic-reel-kit/README.md) and the [V10.2 test report](cinematic-reel-kit/V10.2-TEST-REPORT.md).


A skill for turning a talking clip into a vertical 1080×1920 reel with synchronized captions, 3D scenes, and voice-first editing. Built originally by **Sharief Abdelmonem · AI Integration Coach** (#ai_with_sharief).

## V9.2 changes

- The master prompt now ships inside the repository. `AGENTS.md` is the agent entry point, `SKILL.md` holds the workflow, and `INSTINCT-PROMPT-V9.1.md` keeps its old filename as the canonical V9.2 master. The prompt no longer has to be pasted for every video.
- `scripts/policy_gate.py` records a read acknowledgement for each project, bound to the hashes of the current policy files, the policy gate code and the source video. Missing, stale or copied acknowledgements block the official transcript entry, Director compilation and rendering.
- New `references/repository-policy-v92.md` and `tests/test_policy_v92.py` cover the gate.
- V9.1 is included in this release: exact untimed spoken text with supplied-text forced alignment (`scripts/manual_transcript.py`, `references/pipeline-v91.md`), the hash-bound `director-proof.json` written by `director.py compile`, and the `scripts/pipeline_guard.py` runtime report.
- V9 typography is unchanged: real card frame geometry, top/middle/bottom card placement, and four bundled Arabic families (Cairo, Aref Ruqaa, Noto Naskh Arabic, Noto Kufi Arabic).

## Run

From the repository root, enter the skill directory:

```bash
cd cinematic-reel-kit
```

Set up dependencies on first install, or when they are missing:

```bash
python3 scripts/setup.py
```

Read the policy for each new project, then run the automatic pipeline:

```bash
export REELKIT_RUNTIME=instinct
python3 scripts/policy_gate.py PROJECT show
python3 scripts/policy_gate.py PROJECT ack --confirm-read I_READ_THE_CURRENT_REEL_POLICY
python3 scripts/policy_gate.py PROJECT check
REELKIT_RUNTIME=instinct python3 scripts/make_reel.py VIDEO PROJECT
```

For an existing prepared project, compile or refresh its typography and render it:

```bash
python3 scripts/director.py PROJECT compile --plan director-plan.json --footage auto
python3 scripts/render.py PROJECT typography
python3 scripts/render.py PROJECT check --motion --repair-layout --with-transitions
python3 scripts/render.py PROJECT final PROJECT/reel.mp4 --workers auto
python3 scripts/pipeline_guard.py PROJECT report
```

## Tests

From `cinematic-reel-kit/`:

```bash
python3 -m unittest discover -s tests -p 'test_*.py'
python3 -m unittest tests.test_pipeline_v91 -v
node tests/test_typography_v9.mjs
python3 tests/test_world_geometry.py
python3 tests/test_card_browser_v9.py -v
```

The browser test skips if a browser cannot launch; it is not a pixel-render proof. See [the V9.2 test report](cinematic-reel-kit/V9.2-TEST-REPORT.md), [the V9.1 test report](cinematic-reel-kit/V9.1-TEST-REPORT.md), [the policy contract](cinematic-reel-kit/references/repository-policy-v92.md) and [the manual alignment notes](cinematic-reel-kit/references/pipeline-v91.md).

Bundled font files are in [vendor/fonts](cinematic-reel-kit/vendor/fonts/), with licenses in [licenses](cinematic-reel-kit/licenses/). The full skill instructions are in [SKILL.md](cinematic-reel-kit/SKILL.md).
