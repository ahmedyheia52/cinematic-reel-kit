# Writing scenes

```json
{
 "palette": {"accent":"#A8431F","light":"#FF9A57","color":"#A03E1C","dark":"#0B0807","cream":"#F3EDDF","ink":"#0B0A08"},
 "quality3d": "cinematic",      // cinematic, draft or classic
 "calm": true,                  // gentle camera and transition for solemn stories
 "keyFont": "ruqaa",            // "ruqaa" = calligraphic, for wisdom, religion, stories. "cairo" = bold modern, for tutorials and business
 "source": "Source: CBC", "logoCorner": "left", "logoH": 124,
 "full": {"scale":1.12,"y":-330},   // moves the footage in every "full" scene; can also sit inside one scene
 "cover": {"at":5.9, "bg":"dark", "footage":"full", "lines":[{"t":"إياك أن","role":"small","s":130},{"t":"تتكبر","role":"accent","s":330}]},
 "scenes": [
  {"at":0, "bg":"dark", "footage":"full", "tr":"z",
   "lines":[{"t":"فإياك@.05 أن@1.2","role":"small"},{"t":"تتكبر@1.4","role":"accent"},{"t":"بما@2.24 أُعطيت@2.6","role":"mid"}]},
  {"at":3.72, "bg":"dark", "prop":"gift", "beam":true, "cues":[4.75],
   "lines":[{"t":"لتنسى@3.8","role":"key"},{"t":"مَن@4.54 أعطاك@4.82","role":"accent","slot":"bottom"}]},
  {"at":5.62, "bg":"cream", "footage":"card", "lines":[ ... ]}
 ]
}
```
(The file itself must be plain JSON, no comments. Leave the `auto` block alone; scripts write it.)

- **All times are seconds in the source clip**, even after cuts. `word@time` is when it is spoken. A word without a time appears with the one before it (at scene start for the first word). Use `_` for a space inside one word group.
- `at`: scene start, about 0.1 s before its first word. `bg`: `cream`, `dark`, `color`. `tr` (how this scene enters): `u` up, `l` side, `z` zoom.
- `footage`: `full` (always `bg: dark`), `card`, `cutout` (options `scale`, `headTop`). Legacy scenes have footage or a prop, not both. V6 explicitly supports compositing with speaker_card / speaker_cutout and one prop or authorized B-roll background; see director-v6.md.
- V9 adaptive card scenes: `cardPlacement` top/middle/bottom, optional `cardY` destination top. Caption block uses actual largest safe band and cannot override it with a conflicting lock. `auto.card` remains source crop. `typographyStyle` selects the scene preset. Legacy line/cover behavior is unchanged.
- Line options: `role`, `slot` (`top` default, `bottom`), `s` size, `strike` time (line through it), `out` time (disappears), `group` 0/1 (two sets of lines sharing the space one after the other: give the first set `out`).
- Roles: `small` light connecting words, `mid`, `key` main word, `huge` one or two short words, `accent` main word in colour, `pill` in a coloured box. Typical scene: small + key or accent + pill.
- **English or mixed lines**: write words in normal reading order. A line with Arabic runs right to left and keeps English phrases inside it in English order; a line with no Arabic runs left to right.
- The picture moves in slightly on the first big word of a footage scene. `"punch": false` turns it off (one scene or the whole project), a number sets the time.
- `cover`: a still image, words without times. `at` = source second of the frame. It can use `prop` instead of footage; `q` = seconds after the prop's cue.
- `outro` is written by brand.py: `{"dur":2.4,"cta":"","handle":"","bg":"dark"}`. Delete it for no end card.
- `cues`: times that drive the prop. `hits`: times for a low impact sound with `--sfx`. `beam`: light rays, dark scenes only.
- Write what is said. Fillers (يعني، إيه) and stutters may be left out of the text; nothing may be added. English terms stay in English.

## Layout is automatic
Lines are stacked by their real ink height, so they cannot touch each other, and the prop is scaled into the space left. `check` prints warnings:
`text shrunk` or `only N px left` = shorten or split the scene. `timed outside this scene` = wrong `at` or word time.

V2 frames symbolic props within the free space using bounds sampled across their motion. For intentional custom framing set `autoFrame: false` on the project or `opts: {"fit": false}` on a prop. `opts.scale` scales the fitted prop, `opts.offsetX` and `opts.offsetY` shift it in canvas pixels. Check the beginning, middle and end with `render.py PROJECT check --motion`. Use render.py preview --profile draft for fast previews. Final ignores an accidental draft quality3d setting and preserves an intentional classic style. Quality: `cinematic` (default, filmic lighting and shadows), `draft` (preview only; similar materials, no shadow maps), `classic` (legacy lighting and fit but V2 geometry).

Words stay out of the bottom of the frame, where phone apps put the caption and buttons. `"safe": false` uses the full height (for clips that will not go to Reels, TikTok or Shorts).
In `full` scenes the text sits from y 1050 down (1130 with `safe` off). The chin must end above about y 1000: set `full.y` negative until it does. `full.x` and `scale` move a speaker who sits at the edge back to the middle.

## Props (what each one says)
| Prop | Meaning | cues |
|---|---|---|
| rock_lift | burden or harm being lifted | 0 lift |
| rock_fall | something falls on you, impact | 0 impact |
| shatter | a problem breaking apart, dissolving | 0 burst |
| chain_break | release, freedom, end of hardship | 0 snap |
| lock | difficult, blocked, needs access | 0 lock closes |
| door | condition met, opportunity, answer | 0 opens |
| stairs | many steps, long process | |
| infinity | keeps going, repeats, never ends | |
| hourglass | time passing, waiting | |
| domino_row | long line of similar things, drawn out | |
| towers | ambition, growth, achievements | |
| coins | poor to rich, money, savings | 0 stacks arrive |
| balloon | pride, hype, inflated ego or price | 0 deflates (leave out to stay full) |
| balance | balance, justice, comparison | |
| water | calm, contentment, ripple effect | |
| clay | origin, being shaped. `opts.reverse` = lump becomes a pot | 0 change |
| gift | a gift, blessing, surprise | 0 opens |
| lantern | wisdom, idea, guidance | 0 lights up |
| ring_missing | something is missing, incomplete | 0 piece drops |
| code_glyph | code, HTML, technology | |
| paper_flip | A is like B. `opts {front, back, frontCode}` | 0 flips |
| file_cards | file types, options. `opts.cards` up to 4 | one per card, then one more = fly away |
| wifi | internet. No cues = working | 0 dies, 1 slash |
| browser | website, app. `opts {url,title,sub,button}` | 0 click |
| orbit | animation, creativity, many elements | |


## 50 symbolic story props

For these props, omit cues to let the action automatically fit the shot; use explicit
`cues` in **absolute source seconds** when an action must land on a spoken word.
The numbers below denote cue indexes, not timestamps. Optional `opts.speed` overrides
the automatic playback rate (1 = authored pace). Suggested local timings are exported
as `STORY_CUES` in `engine/props.js`; do not copy local offsets directly into the source timeline.
For a calm visual style use `"calm": true`.

| Prop | Meaning | Optional cues |
|---|---|---|
| quran_open | reflection, sacred book on stand (blank pages; symbolic) | 0 open, 1 turn |
| prayer_beads | remembrance, dhikr | 0 movement |
| mosque_arch | peaceful sanctuary, guidance | 0 light |
| crescent | moon, time, Ramadan | 0 reveal |
| guidance_compass | guidance, finding direction | 0 align |
| prayer_rug | prayer | 0 unroll |
| prayer_window | opening shutters and warm window light; quiet prayer atmosphere | 0 open |
| seed_grow | patience, gradual growth | 0 grow |
| tree_storm | resilience, hardship passes | 0 storm subsides |
| rock_obstacle | overcoming a barrier | 0 move aside |
| tunnel_light | relief after hardship | 0 approach light |
| candle_hope | hope, guidance | 0 ignite |
| rain_drought | renewal after drought | 0 rain, 1 renewal |
| butterfly_emerge | transformation | 0 open, 1 emerge |
| sunrise_hope | a new dawn | 0 rise |
| two_paths | choices | 0 choose |
| footsteps_return | return, repentance | 0 turn back |
| clean_mirror | purification | 0 clear |
| new_page | a new beginning | 0 turn, 1 settle |
| leaf_regrow | healing, renewal | 0 growth, 1 leaves |
| clear_water | clarity, peace | 0 clear |
| wheat_growth | work and harvest | 0 grow |
| bird_provision | trust and provision | 0 flight, 1 provision |
| well_water | water, provision | 0 lower, 1 raise |
| sailing_boat | journey, perseverance | 0 journey |
| stream_flow | flow of goodness | 0 flow |
| palm_dates | fruit of effort | 0 reveal |
| leaf_fall | transience | 0 fall |
| candle_life | passing of life | 0 burn, 1 fade |
| sundial | time | 0 shadow movement |
| sand_hourglass | glass hourglass, moving sand | 0 pour |
| dandelion | letting go | 0 disperse |
| vanishing_footprints | passing traces | 0 wash away |
| heart_heal | healing a broken heart | 0 join |
| heart_clean | purification of the heart | 0 cleanse |
| shared_arch | joined stone arch; support and connection | 0 assemble, 1 keystone |
| feather_balance | justice, weighing deeds | 0 weigh |
| untangle_rope | a difficult problem resolved | 0 untangle |
| ark_storm | rescue through a storm, symbolic ark | 0 storm subsides |
| ancient_well | well, ancient story | 0 lower bucket |
| torn_shirt | torn garment, story metaphor | 0 tear |
| grain_storage | harvest, preparation | 0 harvest, 1 storage |
| parting_sea | deliverance, opening a path | 0 open |
| river_basket | trust, journey along river | 0 float |
| ancient_cave | refuge, light | 0 illuminate |
| ancient_city | ancient setting, lessons | 0 light changes |
| oil_lamp | hope, guidance | 0 ignite |
| mountain_path | gradual progress | 0 climb |
| olive_branch | peace and renewal | 0 growth |
| bridge_crossing | overcoming difficulty | 0 build, 1 cross |

These are original symbolic illustrations rather than specific historical reconstructions.
Select them based on the spoken idea. For explicit religious stories, keep the imagery
respectful and avoid fabricated quotations or figures of prophets.


Pick the picture behind the sentence, not a literal drawing of a word. If two props fit, take the one that changes at the key word. If nothing fits, write a new one.

## A new prop
Put `custom.js` in the project: `import {THREE,cl,io,back,mesh,mat,rb,stage,ACC,GLOW,INK,CHROME,CREAM,GOLD,STONE} from '/kit/core3d.js'; export const PROPS={ my_prop:{ build(o){const st=stage(); ...; st.s.add(obj); return st}, draw(st,u,q,o){ ... } } };`
`u` = seconds since the scene began, `q[0]` = seconds since cue 0 (negative before it). Stay inside 4.0 wide by 4.6 high around the origin. Everything must be computed from `u` and `q`, never from the previous frame. Use the palette materials. Copy a similar prop from `engine/props.js` as a start. No figures of God, prophets or angels, and no real people.

## Palettes
If the user has a logo or colours, `brand.py` writes the palette: do not edit it by hand. Use this list only when they have none.
Three tones and one accent. `light` is the accent as it glows on black.
- Yellow, energetic, tutorials: #E0A800, #FFCA00, #B98500, keyFont cairo
- Calm, faith: #0C7A50, #4BE3A4, #0B6341, dark #070B09
- Earth, humility, stories: #A8431F, #FF9A57, #A03E1C, dark #0B0807
- Drama: #B00020, #FF5468, #9C0A20
- Business, tech: #1F4FD8, #7FA6FF, #173CA6, dark #070A12

## V3 additions
75 current stock prop IDs are available (three old IDs migrate to hand-free replacements). The autonomous director now adds explicit scene entrance `transition` objects, `camera`, `cameraMoves`, `lighting`, and word-intact `textMotion` (also per line). Legacy scene JSON remains supported. For the complete new workflow and schema, read [directing.md](directing.md). The assistant authors indexed editorial choices; captions and source-time ranges are compiled from the verified transcript rather than manually rewritten.

## V4: world-scale illustrations
V7 makes every one of the 75 current IDs available as an immersive world. The original 10 worlds remain, and 65 subjects now have built-out environmental sets. The V7 compiler sets visual:"world" and an appropriate grade automatically. Three old hand IDs map to replacements rather than rendering hands. Explicit visual:"prop", visualStyle:"classic_props" or quality3d:"classic" retain legacy miniature framing but still use hand-free replacements. See worlds-v7.md. Use cinematic compositions only with intentional speaker/card/cutout placement.

| ID | Visual language / shot ideas |
|---|---|
| tree_storm | Rooted olive tree, weathered bark, uneven woodland floor, thousands of leaves, changing weather and light. Hero angle or roots detail. |
| seed_grow | Low near-ground camera, rough mineral earth, imperfect cracks, staged stem and leaf growth. |
| tunnel_light | Repeated weathered masonry, actual perspective depth and a far light source; camera moves through the passage. |
| candle_hope | Tapered wax drips, wick, flame and motivated lighting in a dark setting. |
| sunrise_hope | Deep rocky landscape and changing sun/sky; wide or slow reveal. |
| ark_storm | Curved open hull, weathered planks, railing, roof, continuous waves and foam; no occupants. |
| parting_sea | Tall animated water surfaces opening a passage in depth. Symbolic illustration, not historical reconstruction. |
| ancient_cave | Irregular rock walls and deep cavern lighting; slow reveal, no occupants. |
| heart_heal | Matching fracture contours, a restored stone heart and metal repair seam. |
| ancient_well | Staggered stone masonry, slatted bucket and rope, landscape and high-angle shots. |

These are original stylized procedural geometries, not scanned or photorealistic film assets. They intentionally use the existing bundled Three.js, local textures, seeded geometry and event times. Do not claim to reproduce a historical event literally. Use speaker/typography or the old prop mode if the world is not narratively relevant.
