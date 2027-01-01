# Scenes and compositions (V11)

A scene is one entry in `project.json` `scenes`. The Director writes it; hand-editing is blocked by the pipeline guard unless the Director compiles it.

## Scene fields

- `at`: start second in the source timeline. `lines`: the captions, each with timed words (`word@12.34`).
- `bg`: `dark`, `cream` or `color`. The Director derives it from the visual style's page.
- `footage`: `full`, `card` or `cutout` (options `scale`, `headTop`). There is no prop layer in V11.
- `composite`: `speaker_card` or `speaker_cutout` over authorized B-roll. A composite needs one background and the speaker, nothing else.
- `broll`: an authorized local B-roll asset prepared with `scripts/broll.py`.
- `overlay`: a procedural overlay from the engine's overlay list.
- `visualStyle`: `footage` (plain footage, no editorial layer), `editorial_motion`, `infographic_motion`, `speaker_focus`, `hybrid`, `editorial_portrait`.
- `typographyStyle`: `cinematic`, `editorial`, `quiet`, `statement`. Size, weight and family come from the source's role ladder; the style chooses the motion preset.
- `textMotion`, `transition`, `speakerShot`, `cardPlacement`, `cardY`.
- `infographic` plus `composition`: a flat composition, below.

## Compositions

`infographic_motion` (or any flat page that sets `infographic`) draws one composition. A scene that declares one draws that composition only: no editorial ring, no focus brackets, no scatter.

| type | data | what it draws |
| --- | --- | --- |
| `ruler` | none | a measured rule with a travelling marker |
| `multiply` | none | a balance weighing the same thing twice |
| `months` | none | one baseline, an outlined plate and a filled bar rising to three times it |
| `referent` | none | a clause, a bracket on the referent, a leader to the names |
| `timeline` | `groups: [{label,count},{label,count}]`, `cue` | two runs of marks on one baseline with a seam between them that opens on cue |
| `repeat` | `phrase` (optional), `qualifier`, `cue` | a phrase once on a plate, one bracket closing it, the qualifier beneath; no plate frame when the scene already has footage |
| `count` | `count`, `label`, `attribution`, `cue` | marks counted onto a baseline, a brace carrying the number, the source plate beneath |

`count` takes 1..40 marks. `timeline` takes two groups of 1..40. `cue` is seconds from the start of the scene, not the source timeline. `repeat` draws the phrase only when one is given, so a card can carry just the bracket and the qualifier.

The Director validates the data at compile time and refuses a beat with a malformed composition.

```json
{"start":17,"end":27,"visualStyle":"infographic_motion","infographic":"timeline",
 "composition":{"groups":[{"label":"جمادى الآخرة","count":30},{"label":"رجب","count":30}],"cue":2.2}}
```

## The drawn style (`illustration`)

Symbolic things, drawn by code, for a sentence that is a thing rather than a chart or a count. No characters and no people: the subject is an object, a place or a mark, chosen for what the sentence means. No images, no models.

```json
{"start":7.99,"end":16.24,"visualStyle":"illustration",
 "illustration":{"symbol":"threshold","x":0.5,"scale":1.0,"mood":"dark","cue":0.6}}
```

- `symbol`: `threshold`, `door_ajar`, `window_bars`, `window_rain`, `lamp`, `stone`, `weight`, `mark`, `crack`, `scale`, `wall`. `weight` is a slab pressing a beam that sags under it; `crack` is a polished surface with a break across it.
- `x`: where the symbol stands across the frame (0..1). `scale`: its size.
- `mood`: `dark` (a dark room and one warm light with its spill) or `light` (a lit page with the symbol drawn in ink). Both are moods, not requirements; the sentence decides.
- `cue`: seconds from the start of the scene when the light comes up.

The symbol is chosen for what the sentence means, not for a word in it. The set grows as sentences need new symbols, and the style is documented beside the others so any reel can use it.

## Captions

Captions are drawn by the source's own typography: the role ladder in `references/typography-v9.md`, the source's ink rule for the page, and its word entrance and exit. They sit in the layout band, stacked by measured ink height so lines cannot touch. There is no adaptive placement, no two-tier display line, no per-word sampled ink and no caption scrim in V11.

## Checking a project

`python3 scripts/render.py PROJECT check --motion --with-transitions` renders `check.jpg` (every scene at three times) and reports warnings: unknown values, text that had to shrink, scenes that leave no room, invalid composites. Fix or visually verify before a final render.
