# Caption rules — binding for every project

These rules are not advice for one clip. They are the kit's caption contract, they
apply to every project built with this repo, and each one has a check in
`scripts/caption_rules.py`. The checks are the judge: a project that breaks a rule
does not ship.

Run them on any project:

```
python3 scripts/caption_rules.py PROJECT                 # static rules from project.json
python3 scripts/caption_rules.py PROJECT --tiers t.json  # + rendered contrast per pulse
python3 scripts/caption_rules.py --engine                # the engine-side rules
python3 -m pytest tests/test_caption_rules.py -q
```

## R1 — Two tiers, always
Every caption has a normal tier and a display tier. The normal tier is set in the
body face (Cairo) and carries the sentence; the display tier carries the one phrase
the beat is about. A scene may run with no display tier when nothing in the sentence
earns it (R5), but it never renders a single flat tier.

## R2 — The display tier's face, stretch and colour
The display tier is Aref Ruqaa, stretched with kashida to the width of the caption
band. Its colour comes from the video's own palette accent. Gold is an option a
palette may carry, never the default.

## R3 — Readable normal tier, one or two lines
The normal tier is set at a real caption size: never below 58px at 1080x1920. At most
two normal lines are on screen at any instant.

## R4 — Pulses on the spoken clock
Long sentences are split into pulses on the measured word timings. Each pulse appears
on its own words, clears the pulse before it, is never ahead of the audio and never
lags it, and stays on screen for at least 1.2 seconds.

## R5 — Emphasis is optional and earned
A beat carries a display tier only when one word or phrase in it deserves the weight.
The choice is made from the voice and the meaning together: word-level loudness and
pitch from the original audio, pauses, and what the sentence is actually about. When
prosody and meaning disagree, meaning wins. Every pulse records the word it
emphasises, its measured voice energy and the reason it was chosen.

## R6 — Contrast against the picture
The display tier's colour is chosen by measuring the pixels actually behind the word
in that scene, not the palette alone. When the palette accent cannot carry at least
3:1 against that background, the tier switches to the light or the dark ink that
does. Every pulse is checked.

## R7 — The block stays in the band
The whole caption block sits inside the caption band of its scene. It never crosses
the card, the drawn composition or the speaker's face.

## R8 — The mark
The Kufic mark sits top right at about 110px, on every scene, with no dark backing
plate even on light scenes.

## R9 — Palette per video
Every video gets its own palette, sampled from the clip. No palette is inherited from
another project.

## R10 — No 3D
There is no 3D path in this kit. No props, no world, no three.js. Drawn styles are
flat code drawings.

## Where the checks live
| rule | check | file |
| --- | --- | --- |
| R1 | `two_tiers` | scripts/caption_rules.py |
| R2 | `display_face_and_colour` | scripts/caption_rules.py + engine `drawTwoTier` |
| R3 | `normal_tier_size`, `max_two_lines` | scripts/caption_rules.py |
| R4 | `pulse_dwell`, `pulse_timing` | scripts/caption_rules.py |
| R5 | `emphasis_justified` | scripts/caption_rules.py |
| R6 | `display_contrast` | scripts/caption_rules.py (`--tiers`) |
| R7 | `block_in_band` | scripts/caption_rules.py |
| R8 | `logo_placement` | scripts/caption_rules.py |
| R9 | `palette_present` | scripts/caption_rules.py |
| R10 | `no_3d` | scripts/caption_rules.py (`--engine`) |
