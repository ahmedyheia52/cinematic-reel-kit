# V11 visual direction: the flat kit

V11 is a version of the kit, not a treatment of one clip.

## The two changes

1. **Captions are the upstream source's.** The role ladder, the fonts, the ink rule per page, the entrance and the exit are the source engine's, drawn in the source's layout band. Everything the fork had added on top of that is gone.
2. **No 3D.** The prop engine, the world engine, the three.js vendor tree and the tools that previewed them are deleted. Nothing can draw a 3D object: there is no flag, no setting and no code path.

## What replaces a prop

A flat composition, chosen for what the sentence needs. The library is `ruler`, `multiply`, `months`, `referent`, `timeline`, `repeat`, `count`. Each takes its own data, so the same type produces a different drawing for a different sentence.

## Choosing across a reel

Vary the device scene to scene and do not let two neighbours share one:

- full-frame speaker for credibility and for the opening and close;
- the prepared cutout portrait when the face carries the line;
- a card when the speaker should stay present behind a plate;
- authorized B-roll when a real place or thing is meant;
- a flat composition when the sentence has a structure: a sequence, a repetition, a count, a comparison, a reference.

A composition that only decorates the page is wrong. Each one draws the sentence's own structure: the count in a count, the seam in a sequence, the repetition in a repeat.

## Page and palette

The palette comes from the reel, sampled from the clip itself or supplied. Dark pages carry light ink, cream pages carry ink; the composition uses the palette's accent for the one thing it is pointing at, and nothing else.

## The illustration style: symbols, not characters

**The rule.** The illustration style draws symbolic things that express the meaning of the sentence. No characters, no people. The subject is an object, a place or a mark - a threshold, a door left ajar, a scale, a wall, a window, a lamp, a line on a surface - and the symbol is chosen for what the sentence means, never for a word inside it.

**Everything else is chosen per scene.** The place, the light, whether the scene is dark or lit, and the palette all follow the sentence and the reel's own variety. A dark room with one warm light and its spill across the floor is one available mood, not a requirement; a lit page with the symbol drawn in ink is another. Vary it across a reel the same way the other styles vary, and let the sentence decide whether it wants darkness or daylight.

The drawn set is data: a scene names its symbol, where it sits, its mood and when its light comes up. The symbols that exist are `threshold`, `door_ajar`, `window_bars`, `window_rain`, `lamp`, `stone`, `mark`, `scale` and `wall`; the set grows as sentences need new ones.
