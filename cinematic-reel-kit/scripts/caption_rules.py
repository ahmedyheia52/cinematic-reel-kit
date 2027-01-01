"""Caption rules of the kit, and the checks that enforce them.

docs/CAPTION-RULES.md is the contract; this module is the judge. Every project
built with this kit runs the same checks, so a rule cannot be true for one clip
and false for the next.

    python3 scripts/caption_rules.py PROJECT [--tiers tiers.json] [--json]
    python3 scripts/caption_rules.py --engine
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

MIN_CAPTION_PX = 58          # R3: readable normal tier at 1080x1920
MAX_LEAD_LINES = 2           # R3: at most two normal lines on screen at once
MIN_DWELL = 1.2              # R4: a pulse stays long enough to be read
MIN_CONTRAST = 3.0           # R6: display tier against the picture behind it
LOGO_H = (90, 130)           # R8: the mark is about 110px
EMPH_PREFIX = "emph"         # R1/R2: the display tier's roles
DISPLAY_ROLES = {"emph_size", "emph_font", "emph_colour"}
FPS_FALLBACK = 30.0
ENGINE_DIR = Path(__file__).resolve().parents[1] / "engine"


def words(line):
    """(text, at) for each timed word of a compiled caption line."""
    out = []
    for chunk in str(line.get("t", "")).split():
        if "@" in chunk:
            text, _, at = chunk.rpartition("@")
            try:
                out.append((text, float(at)))
            except ValueError:
                out.append((text, None))
        else:
            out.append((chunk, None))
    return out


def line_start(line):
    ats = [a for _, a in words(line) if a is not None]
    return min(ats) if ats else 0.0


def scene_bounds(project, i):
    scenes = project.get("scenes", [])
    fps = float((project.get("auto") or {}).get("fps") or FPS_FALLBACK)
    start = float(scenes[i].get("at", 0))
    if i + 1 < len(scenes):
        return start, float(scenes[i + 1].get("at", start))
    total = (project.get("auto") or {}).get("total")
    end = float(total) / fps if total else start + 4.0
    return start, end


def line_window(line, start, end):
    """When a compiled line is on screen: its own first word to its out time."""
    t0 = line_start(line) or start
    off = line.get("out")
    t1 = float(off) if off is not None else end
    return t0, max(t0, t1)


def is_emph(line):
    return str(line.get("role", "")).startswith(EMPH_PREFIX)


def _v(rule, scene, detail):
    return {"rule": rule, "scene": scene, "detail": detail}


def check(project, tiers=None):
    """Every rule that can be judged from the compiled project. Returns violations."""
    bad = []
    scenes = project.get("scenes", [])
    # A render reports the band it actually used; prefer it over the stored one.
    rendered = {}
    for entry in tiers or []:
        if isinstance(entry, dict) and entry.get("i"):
            rendered[int(entry["i"])] = entry

    for i, scene in enumerate(scenes):
        lines = scene.get("lines") or []
        if not lines:
            continue
        start, end = scene_bounds(project, i)

        # R1: a caption always carries a normal tier, and a display tier when earned.
        leads = [l for l in lines if not is_emph(l)]
        if not leads:
            bad.append(_v("two_tiers", i + 1, "scene has no normal-tier line"))

        # R3: a lead line may not pin itself below the caption floor.
        for line in leads:
            size = line.get("size")
            if size is not None and float(size) < MIN_CAPTION_PX:
                bad.append(_v("normal_tier_size", i + 1,
                              f"line pinned at {size}px, floor is {MIN_CAPTION_PX}px"))

        # R3: at most two normal lines on screen at any instant.
        step = 0.05
        t = start
        worst = 0
        while t <= end + 1e-6:
            live = [l for l in leads if line_window(l, start, end)[0] <= t < line_window(l, start, end)[1]]
            worst = max(worst, len(live))
            t += step
        if worst > MAX_LEAD_LINES:
            bad.append(_v("max_two_lines", i + 1,
                          f"{worst} normal lines on screen at once, limit is {MAX_LEAD_LINES}"))

        # R4: every pulse stays long enough to read. A pulse is the group of one
        # or two lines that appear together, not an individual line.
        pulses = {}
        for line in lines:
            pulses.setdefault(line.get("group", 0), []).append(line)
        for _, group_lines in sorted(pulses.items()):
            t0 = min(line_window(l, start, end)[0] for l in group_lines)
            t1 = max(line_window(l, start, end)[1] for l in group_lines)
            if t1 - t0 < MIN_DWELL:
                text = " ".join(str(l.get("t", "")) for l in group_lines)[:24]
                bad.append(_v("pulse_dwell", i + 1,
                              f"pulse '{text}' lasts {t1-t0:.2f}s, floor is {MIN_DWELL}s"))

        # R5: an emphasis carries the word, the voice energy and the reason.
        for line in lines:
            if not is_emph(line):
                continue
            if line.get("emphasis") is None:
                bad.append(_v("emphasis_justified", i + 1, "display tier names no emphasised word"))
            if line.get("emphasisEnergy") is None:
                bad.append(_v("emphasis_justified", i + 1, "display tier records no voice energy"))
            if not line.get("emphasisReason"):
                bad.append(_v("emphasis_justified", i + 1, "display tier records no reason"))

        # R2: the display tier is one of the display roles, never the body role.
        for line in lines:
            if not is_emph(line):
                continue
            if str(line.get("role")) not in DISPLAY_ROLES:
                bad.append(_v("display_face_and_colour", i + 1,
                              f"display tier role {line.get('role')!r} is not a display role"))

        # R7: the caption block stays inside the band and off the card.
        info = rendered.get(i + 1) or {}
        zone = info.get("captionZone") or scene.get("captionZone") or {}
        if zone:
            top = float(zone.get("y", 0))
            bottom = top + float(zone.get("h", 0))
            if top < 0 or bottom > 1920:
                bad.append(_v("block_in_band", i + 1, f"band {top:.0f}-{bottom:.0f} leaves the frame"))
            # Only a scene that actually carries a card has a card to avoid; the
            # project's card area is where cards may be placed, not a card.
            # The band is judged where it is decided: the render reports the band it
            # actually used. The stored zone is pre-trim, so the card test needs it.
            cb = info.get("cardBounds")
            rendered_zone = bool(info.get("captionZone"))
            card = [0, float(cb.get("y", 0)), 0, float(cb.get("h", 0))] if cb else None
            if card is None and rendered_zone:
                card = (project.get("auto") or {}).get("card")
            if card and zone:
                cy = float(card[1])
                if bottom > cy and top < cy + float(card[3]):
                    bad.append(_v("block_in_band", i + 1, "band crosses the card"))

    # R8: the mark.
    if project.get("logoCorner") != "right":
        bad.append(_v("logo_placement", 0, f"logoCorner is {project.get('logoCorner')!r}, must be 'right'"))
    h = project.get("logoH")
    if h is None or not (LOGO_H[0] <= float(h) <= LOGO_H[1]):
        bad.append(_v("logo_placement", 0, f"logoH is {h!r}, expected {LOGO_H[0]}-{LOGO_H[1]}"))

    # R9: a palette of its own.
    palette = project.get("palette") or {}
    for key in ("accent", "ink"):
        if not palette.get(key):
            bad.append(_v("palette_present", 0, f"palette has no {key}"))

    # R10: no 3D on any scene.
    for i, scene in enumerate(scenes):
        if scene.get("prop"):
            bad.append(_v("no_3d", i + 1, f"scene names a 3D prop {scene.get('prop')!r}"))

    # R6: contrast of the rendered display tier, when a render recorded it.
    for entry in tiers or []:
        tier = entry.get("tier") if isinstance(entry, dict) else None
        if not tier:
            continue
        ink = tier.get("ink") or {}
        ratio = ink.get("ratio")
        if ratio is None:
            continue
        if float(ratio) < MIN_CONTRAST:
            bad.append(_v("display_contrast", entry.get("i") or entry.get("scene") or 0,
                          f"display tier contrast {ratio}:1, floor is {MIN_CONTRAST}:1"))
    return bad


def check_engine(engine_dir=ENGINE_DIR):
    """Rules that live in the engine itself, independent of any project."""
    bad = []
    engine_dir = Path(engine_dir)
    engine_js = engine_dir / "engine.js"
    src = engine_js.read_text(encoding="utf-8") if engine_js.exists() else ""

    # R10: the 3D path must stay deleted.
    for gone in ("props.js", "core3d.js"):
        if (engine_dir / gone).exists():
            bad.append(_v("no_3d", 0, f"engine/{gone} is back; this kit has no 3D path"))
    if "three" in src and "import" in src and "three.module" in src:
        bad.append(_v("no_3d", 0, "engine.js imports three"))

    # R1/R2: both tiers exist in the engine and the display tier has its own face.
    for needle, rule, detail in (
        ("drawTwoTier", "two_tiers", "engine has no two-tier caption renderer"),
        ("emphOf=", "two_tiers", "engine cannot find the display tier"),
        ("emph_size", "display_face_and_colour", "engine has no display role"),
        ("kashidaFit", "display_face_and_colour", "display tier is not kashida stretched"),
        ("Ruqaa", "display_face_and_colour", "display tier does not use the display face"),
        ("contrastInk", "display_contrast", "display tier does not measure its background"),
    ):
        if needle not in src:
            bad.append(_v(rule, 0, detail))

    # R3: the caption floor is in the engine, not in one project.
    if f"Math.max({MIN_CAPTION_PX}," not in src:
        bad.append(_v("normal_tier_size", 0,
                      f"engine lead size has no {MIN_CAPTION_PX}px floor"))
    return bad


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("project", nargs="?", help="project directory")
    ap.add_argument("--tiers", help="JSON list of rendered scene tiers ({i, tier})")
    ap.add_argument("--engine", action="store_true", help="check the engine-side rules only")
    ap.add_argument("--inventory", action="store_true", help="list every capability, used or not")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)

    bad = []
    if args.engine:
        bad += check_engine()
    if args.project:
        project = json.loads((Path(args.project) / "project.json").read_text(encoding="utf-8"))
        tiers = json.loads(Path(args.tiers).read_text(encoding="utf-8")) if args.tiers else None
        bad += check(args.project and project, tiers)

    if args.inventory:
        project = json.loads((Path(args.project) / "project.json").read_text(encoding="utf-8"))
        rows = inventory(project)
        if args.json:
            print(json.dumps({"capabilities": rows}, ensure_ascii=False, indent=2))
        else:
            for r in rows:
                print(f"{'USED  ' if r['used'] else 'UNUSED'} {r['capability']:<28} {r['what']}")
            print(f"\n{len(rows)} capabilities, {sum(1 for r in rows if not r['used'])} unused.")
        return 0

    if args.json:
        print(json.dumps({"violations": bad, "count": len(bad)}, ensure_ascii=False, indent=2))
    else:
        for v in bad:
            where = f"scene {v['scene']}" if v["scene"] else "project"
            print(f"CAPTION RULE {v['rule']} — {where}: {v['detail']}")
        if bad:
            print(f"\n{len(bad)} caption-rule violation(s). docs/CAPTION-RULES.md is binding.")
        else:
            print("caption rules: all checks pass")
    return 1 if bad else 0




# --- capability inventory -------------------------------------------------
# The kit ships more than any one clip uses. This inventory names every
# capability and whether the project under review actually uses it, so an
# unused capability is a decision, never an accident.

CAPABILITIES = [
    ("caption.two_tier", "display tier + normal tier", lambda p: any(
        str(l.get("role", "")).startswith(EMPH_PREFIX) for s in p.get("scenes", []) for l in s.get("lines", []))),
    ("caption.pulses", "pulses on the spoken clock", lambda p: any(
        l.get("out") is not None for s in p.get("scenes", []) for l in s.get("lines", []))),
    ("caption.card", "framed speaker card", lambda p: any(
        s.get("cardPlacement") or s.get("cardScale") for s in p.get("scenes", []))),
    ("camera.speakerShot", "speaker camera move", lambda p: any(
        s.get("speakerShot") for s in p.get("scenes", []))),
    ("camera.camera", "per-scene camera path", lambda p: any(
        s.get("camera") for s in p.get("scenes", []))),
    ("motion.punch", "key-word punch-in", lambda p: any(
        s.get("punch") is not None for s in p.get("scenes", []))),
    ("motion.textMotion", "text motion per scene", lambda p: any(
        s.get("textMotion") for s in p.get("scenes", []))),
    ("transitions", "scene transitions", lambda p: any(
        s.get("transition") for s in p.get("scenes", []))),
    ("style.illustration", "drawn illustration scenes", lambda p: any(
        s.get("visualStyle") == "illustration" for s in p.get("scenes", []))),
    ("style.infographic_motion", "flat composition scenes", lambda p: any(
        s.get("visualStyle") == "infographic_motion" for s in p.get("scenes", []))),
    ("style.editorial_motion", "editorial motion scenes", lambda p: any(
        s.get("visualStyle") == "editorial_motion" for s in p.get("scenes", []))),
    ("style.editorial_portrait", "cutout portrait scenes", lambda p: any(
        s.get("visualStyle") == "editorial_portrait" for s in p.get("scenes", []))),
    ("style.hybrid", "hybrid scenes", lambda p: any(
        s.get("visualStyle") == "hybrid" for s in p.get("scenes", []))),
    ("style.speaker_focus", "speaker focus scenes", lambda p: any(
        s.get("visualStyle") == "speaker_focus" for s in p.get("scenes", []))),
    ("library.ruler", "ruler composition", lambda p: any(
        s.get("infographic") == "ruler" for s in p.get("scenes", []))),
    ("library.multiply", "multiply composition", lambda p: any(
        s.get("infographic") == "multiply" for s in p.get("scenes", []))),
    ("library.months", "months composition", lambda p: any(
        s.get("infographic") == "months" for s in p.get("scenes", []))),
    ("library.referent", "referent composition", lambda p: any(
        s.get("infographic") == "referent" for s in p.get("scenes", []))),
    ("library.timeline", "timeline composition", lambda p: any(
        s.get("infographic") == "timeline" for s in p.get("scenes", []))),
    ("library.repeat", "repeat composition", lambda p: any(
        s.get("infographic") == "repeat" for s in p.get("scenes", []))),
    ("library.count", "count composition", lambda p: any(
        s.get("infographic") == "count" for s in p.get("scenes", []))),
    ("cover", "cover frame", lambda p: bool(p.get("cover"))),
    ("broll", "b-roll cutaways", lambda p: any(
        s.get("broll") for s in p.get("scenes", []))),
    ("brand.logo", "brand mark", lambda p: bool(p.get("logoCorner"))),
    ("palette.per_video", "palette sampled from the clip", lambda p: bool(
        (p.get("palette") or {}).get("accent"))),
]


def inventory(project):
    """Every capability, used or not, with the evidence for the answer."""
    rows = []
    for name, label, probe in CAPABILITIES:
        try:
            used = bool(probe(project))
        except Exception:
            used = False
        rows.append({"capability": name, "what": label, "used": used})
    return rows


def unused_capabilities(project):
    return [r for r in inventory(project) if not r["used"]]


if __name__ == "__main__":
    sys.exit(main())
