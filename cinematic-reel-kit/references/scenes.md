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

A figure in a place, drawn by code, for a sentence that is a moment rather than a chart. No images, no models: canvas paths driven by scene time. It replaces what the 3D props used to do, and it is a separate style from the infographics.

```json
{"start":7.99,"end":16.24,"visualStyle":"illustration",
 "illustration":{"place":"doorway","figure":{"state":"stand","x":0.5,"facing":"back","scale":0.44},
                 "cue":0.6}}
```

- `place`: `doorway` (warm light through a door), `bars` (a barred window, cold light), `rain` (a window with falling rain), `lantern` (a hanging lantern with its glow), `room` (a bare room and one pool of light).
- `figure.state`: `stand` (a slow sway), `turn` (turns to face away or back), `gesture` (one arm rises), `walk` (crosses the floor, legs swinging).
- `figure`: `x` (0..1 across the frame), `facing` (`front`, `side`, `back`), `scale` (height as a fraction of the frame), `floorY` (where the feet stand).
- `cue`: seconds from the start of the scene when the light comes up and the action begins.

The figure is a cream thobe under a green bisht, faceless, drawn in the palette's dark room. Light carries the meaning: it rises on the cue, pools on the floor, and the room falls away into shadow around it. Each scene draws one place, one figure and one light.

## Captions

Captions are drawn by the source's own typography: the role ladder in `references/typography-v9.md`, the source's ink rule for the page, and its word entrance and exit. They sit in the layout band, stacked by measured ink height so lines cannot touch. There is no adaptive placement, no two-tier display line, no per-word sampled ink and no caption scrim in V11.

## Checking a project

`python3 scripts/render.py PROJECT check --motion --with-transitions` renders `check.jpg` (every scene at three times) and reports warnings: unknown values, text that had to shrink, scenes that leave no room, invalid composites. Fix or visually verify before a final render.
