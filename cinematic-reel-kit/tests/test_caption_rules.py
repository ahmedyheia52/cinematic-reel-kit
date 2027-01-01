"""Each caption rule is tested by breaking it and watching the check catch it.

A check that never fires is not a check. Every test here builds the smallest
project that violates one rule of docs/CAPTION-RULES.md and asserts that the
matching check names it.

    python3 -m pytest tests/test_caption_rules.py -q
    python3 -m unittest tests.test_caption_rules
"""
import copy
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import caption_rules as cr  # noqa: E402


def clean_project():
    return {
        "logoCorner": "right",
        "logoH": 110,
        "palette": {"accent": "#CCAE96", "ink": "#0E0906"},
        "auto": {"fps": 30.0, "total": 120, "card": [0, 60, 1080, 1150]},
        "scenes": [
            {
                "at": 0.0,
                "captionZone": {"x": 84, "y": 1500, "w": 912, "h": 300},
                "lines": [
                    {"t": "قال@0.0 سبحانه@0.4", "role": "mid", "group": 0, "out": 2.0},
                    {"t": "عند@2.0 الله@2.3", "role": "emph_size", "group": 1,
                     "emphasis": 0, "emphasisEnergy": 0.71, "emphasisReason": "meaning",
                     "out": 4.0},
                ],
            },
            {"at": 4.0, "lines": [{"t": "وتعالى@4.0", "role": "mid", "out": 5.8}]},
        ],
    }


def rules(project, tiers=None):
    return [v["rule"] for v in cr.check(project, tiers)]


class RuleTests(unittest.TestCase):
    def test_clean_project_passes(self):
        self.assertEqual(rules(clean_project()), [])

    def test_two_tiers_flags_scene_without_normal_tier(self):
        p = clean_project()
        p["scenes"][0]["lines"] = [p["scenes"][0]["lines"][1]]
        self.assertIn("two_tiers", rules(p))

    def test_normal_tier_size_flags_pinned_small_line(self):
        p = clean_project()
        p["scenes"][1]["lines"][0]["size"] = 40
        self.assertIn("normal_tier_size", rules(p))

    def test_max_two_lines_flags_three_at_once(self):
        p = clean_project()
        p["scenes"][0]["lines"] = [
            {"t": f"سطر{i}@0.{i}", "role": "mid", "out": 2.0} for i in range(3)
        ]
        self.assertIn("max_two_lines", rules(p))

    def test_pulse_dwell_flags_short_pulse(self):
        p = clean_project()
        p["scenes"][1]["lines"][0]["out"] = 4.5
        self.assertIn("pulse_dwell", rules(p))

    def test_emphasis_justified_flags_missing_energy_and_reason(self):
        p = clean_project()
        line = p["scenes"][0]["lines"][1]
        line.pop("emphasisEnergy")
        line.pop("emphasisReason")
        found = [v["detail"] for v in cr.check(p) if v["rule"] == "emphasis_justified"]
        self.assertEqual(len(found), 2)

    def test_display_face_flags_a_body_role_used_as_display(self):
        p = clean_project()
        p["scenes"][0]["lines"][1]["role"] = "emph_bold"
        self.assertIn("display_face_and_colour", rules(p))

    def test_block_in_band_flags_band_outside_frame(self):
        p = clean_project()
        p["scenes"][0]["captionZone"] = {"x": 84, "y": 1800, "w": 912, "h": 400}
        self.assertIn("block_in_band", rules(p))

    def test_block_in_band_flags_band_over_card(self):
        p = clean_project()
        p["scenes"][0]["cardScale"] = 0.63
        tiers = [{"i": 1, "captionZone": {"x": 84, "y": 900, "w": 912, "h": 400}}]
        self.assertIn("block_in_band", rules(p, tiers))

    def test_block_in_band_accepts_a_band_above_the_card(self):
        p = clean_project()
        p["scenes"][0]["cardScale"] = 0.63
        tiers = [{"i": 1, "captionZone": {"x": 84, "y": 1500, "w": 912, "h": 300}}]
        self.assertNotIn("block_in_band", rules(p, tiers))

    def test_logo_placement_flags_wrong_corner(self):
        p = clean_project()
        p["logoCorner"] = "left"
        self.assertIn("logo_placement", rules(p))

    def test_logo_placement_flags_wrong_size(self):
        p = clean_project()
        p["logoH"] = 260
        self.assertIn("logo_placement", rules(p))

    def test_palette_present_flags_missing_accent(self):
        p = clean_project()
        p["palette"].pop("accent")
        self.assertIn("palette_present", rules(p))

    def test_no_3d_flags_a_prop_scene(self):
        p = clean_project()
        p["scenes"][1]["prop"] = "sundial"
        self.assertIn("no_3d", rules(p))

    def test_display_contrast_flags_low_ratio(self):
        tiers = [{"i": 1, "tier": {"ink": {"ratio": 1.8}}}]
        self.assertIn("display_contrast", rules(clean_project(), tiers))

    def test_display_contrast_accepts_good_ratio(self):
        tiers = [{"i": 1, "tier": {"ink": {"ratio": 7.4}}}]
        self.assertNotIn("display_contrast", rules(clean_project(), tiers))


class EngineTests(unittest.TestCase):
    def test_engine_rules_pass_on_this_kit(self):
        self.assertEqual([v["rule"] for v in cr.check_engine()], [])

    def test_engine_rules_flag_a_missing_display_tier(self):
        with tempfile.TemporaryDirectory() as d:
            Path(d, "engine.js").write_text("function nothing(){}", encoding="utf-8")
            found = [v["rule"] for v in cr.check_engine(Path(d))]
        self.assertIn("two_tiers", found)
        self.assertIn("normal_tier_size", found)

    def test_engine_rules_flag_returning_3d(self):
        with tempfile.TemporaryDirectory() as d:
            Path(d, "engine.js").write_text(
                "drawTwoTier emphOf= emph_size kashidaFit Ruqaa contrastInk Math.max(58,",
                encoding="utf-8")
            Path(d, "core3d.js").write_text("// back from the dead", encoding="utf-8")
            found = [v["rule"] for v in cr.check_engine(Path(d))]
        self.assertIn("no_3d", found)


if __name__ == "__main__":
    unittest.main()


class InventoryTests(unittest.TestCase):
    def test_inventory_names_every_capability(self):
        rows = cr.inventory(clean_project())
        self.assertEqual(len(rows), len(cr.CAPABILITIES))
        self.assertTrue(all("used" in r for r in rows))

    def test_inventory_reports_an_unused_capability(self):
        unused = [r["capability"] for r in cr.unused_capabilities(clean_project())]
        self.assertIn("broll", unused)
        self.assertIn("library.timeline", unused)

    def test_inventory_marks_a_used_capability(self):
        p = clean_project()
        p["scenes"][1]["broll"] = "street"
        used = [r["capability"] for r in cr.inventory(p) if r["used"]]
        self.assertIn("broll", used)
