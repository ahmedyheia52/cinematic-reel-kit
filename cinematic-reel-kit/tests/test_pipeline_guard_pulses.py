"""The guard refuses a project that skipped the Director or rendered a wall of text."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from pipeline_guard import PipelineError, validate_caption_pulses  # noqa: E402


def scene(lines):
    return {"at": 0, "lines": lines}


def project(*lines_per_scene):
    return {"scenes": [scene(l) for l in lines_per_scene]}


GOOD = [
    {"t": "قال@0.0 سبحانه@0.4", "group": 0, "out": 2.0},
    {"t": "عند@2.0 الله@2.3", "group": 1, "out": 4.0, "role": "emph_size"},
]


class PulseGuardTests(unittest.TestCase):
    def test_a_pulsed_project_passes(self):
        self.assertTrue(validate_caption_pulses(project(GOOD)))

    def test_a_scene_without_lines_is_refused(self):
        with self.assertRaises(PipelineError) as e:
            validate_caption_pulses(project([]))
        self.assertIn("no caption lines", str(e.exception))

    def test_a_line_without_a_pulse_group_is_refused(self):
        with self.assertRaises(PipelineError) as e:
            validate_caption_pulses(project([{"t": "قال@0.0", "out": 2.0}]))
        self.assertIn("pulse group", str(e.exception))

    def test_a_wall_of_text_that_never_clears_is_refused(self):
        wall = [{"t": "سطر@0.0", "group": 0}, {"t": "سطر@0.5", "group": 0}]
        with self.assertRaises(PipelineError) as e:
            validate_caption_pulses(project(wall))
        self.assertIn("ever clears", str(e.exception))

    def test_a_project_with_no_scenes_is_refused(self):
        with self.assertRaises(PipelineError) as e:
            validate_caption_pulses({"scenes": []})
        self.assertIn("no scenes", str(e.exception))


if __name__ == "__main__":
    unittest.main()
