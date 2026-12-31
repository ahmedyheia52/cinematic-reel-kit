# V9.2 repository-first execution contract

The master prompt is embedded at repository root as `INSTINCT-PROMPT-V9.1.md`
(legacy filename retained). `AGENTS.md` and `SKILL.md` are the agent discovery
entry points. Do not require the user to paste the prompt again.

## New reel lifecycle

1. Use a new project directory for every video. Official source inspection binds
   the exact source bytes to the current acknowledgement; do not replace it.
2. `python3 scripts/policy_gate.py PROJECT show`
3. Actually read the complete canonical master and the required current
   `AGENTS.md`, `SKILL.md`, `README.md`, and listed references.
4. Only after truthful reading:
   `python3 scripts/policy_gate.py PROJECT ack --confirm-read I_READ_THE_CURRENT_REEL_POLICY`
5. `python3 scripts/policy_gate.py PROJECT check`
6. Inspect source and continue the official V9.1 production pipeline.
7. Director proof binds the current acknowledgement; final rendering rejects
   stale or missing policy/Director proof.
8. `python3 scripts/pipeline_guard.py PROJECT report` records policy validity.

The user supplies video only, or video + exact spoken text with no timestamps
or correct sentence boundaries. The manual text is authoritative. The user does
not choose cuts, typography, transitions, camera, visual concepts or technical
settings. Both modes use the same official Director and renderer.

## Trust boundary

The acknowledgement is an explicit host self-attestation. File hashes and
project-path binding detect ordinary stale/copy errors. They cannot prove that
an agent actually read or understood the text, nor prevent deliberate code or
acknowledgement fabrication. A host that does not load installed skill/AGENTS
instructions may still ignore them; do not claim guaranteed automatic reading.
If the host cannot read the repository, stop and disclose that limitation.
