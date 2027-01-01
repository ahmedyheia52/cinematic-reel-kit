import json, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from visual_styles_v10 import (STYLES, PAGE_STYLES, CUTOUT_STYLES, PORTRAIT_HEAD_TOP,
                               PORTRAIT_RADIUS_RATIO, PORTRAIT_DISC_ABOVE_HEAD,
                               classify_style, validate_style, portrait_zone)
from director import compile_plan, audit, check_plan

WORDS = ['دي', 'كانت', 'سنة', 'واحدة', 'وبعدها', 'بدأت', 'مرحلة', 'جديدة']


def project(tmp, masks=True, meta=None):
    """A minimal prepared project: words, auto timeline and, optionally, real masks."""
    p = Path(tmp)
    frames = 60
    j = {'auto': {'fps': 30, 'speech': 60, 'frames': frames, 'segs': [[0, 60, 0]], 'tail': 0},
         'scenes': [], 'palette': {}}
    words = [{'i': i, 'word': w, 'at': round(i * .3, 3)} for i, w in enumerate(WORDS)]
    if masks:
        from PIL import Image
        (p / 'p').mkdir(exist_ok=True)
        frame = Image.new('RGBA', (32, 56), (175, 22, 45, 255))   # a colour frame, not luminance
        for n in range(frames):
            frame.save(p / 'p' / f'{n}.webp')
        (p / 'head.json').write_text(json.dumps([[540.0, 900.0]] * frames))
        if meta is not None:
            (p / 'cutout-meta.json').write_text(json.dumps(meta))
    return p, j, words


class EditorialPortraitV102Tests(unittest.TestCase):
    def test_style_is_registered_and_selectable(self):
        self.assertIn('editorial_portrait', STYLES)
        self.assertTrue(validate_style('editorial_portrait'))
        self.assertIn('editorial_portrait', PAGE_STYLES)
        self.assertIn('editorial_portrait', CUTOUT_STYLES)

    def test_offline_selector_never_guesses_the_portrait_style(self):
        # It needs prepared cutout masks, so only an explicit host decision may pick it.
        texts = ['دي كانت سنة واحدة وبعدها بدأت مرحلة جديدة', 'نسبة الأرقام مقارنة أكثر وأقل',
                 'أنا أقولك اسمع وركز بص لي', 'كلام عام عن موضوع مهم', 'بحر جبل طريق نور']
        for t in texts:
            for mood in ('story', 'neutral', 'tension', 'hope'):
                self.assertNotEqual(classify_style(t, mood)['style'], 'editorial_portrait')

    def test_caption_band_stays_above_the_disc(self):
        z = portrait_zone()
        self.assertEqual((z['x'], z['y'], z['w']), (84, 238, 912))
        r = round(PORTRAIT_RADIUS_RATIO * 1080)
        disc_top = PORTRAIT_HEAD_TOP - r * PORTRAIT_DISC_ABOVE_HEAD
        self.assertLessEqual(z['y'] + z['h'], disc_top - 44, 'captions clear the disc and its ticks')
        self.assertIsInstance(z['h'], int)
        self.assertGreaterEqual(z['h'], 190)

    def test_director_compiles_and_records_the_style(self):
        with tempfile.TemporaryDirectory() as td:
            p, j, words = project(td, meta={'color': True, 'clean': True})
            plan = {'version': 7, 'beats': [{'start': 0, 'end': len(WORDS), 'footage': 'cutout',
                                            'visualStyle': 'editorial_portrait', 'mood': 'story'}]}
            scenes = compile_plan(p, j, words, plan, 'cutout')
            self.assertEqual(scenes[0]['visualStyle'], 'editorial_portrait')
            self.assertEqual(scenes[0]['bg'], 'cream')
            self.assertEqual(scenes[0]['footage'], 'cutout')
            self.assertEqual(scenes[0]['headTop'], PORTRAIT_HEAD_TOP)
            self.assertEqual(scenes[0]['captionZone'], portrait_zone())
            self.assertTrue(audit(p, j, words))
            report = json.loads((p / 'director-audit.json').read_text())
            self.assertEqual(report['visual_styles'], {'editorial_portrait': 1})

    def test_plan_without_the_real_cutout_is_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            p, j, words = project(td)
            plan = {'version': 7, 'beats': [{'start': 0, 'end': len(WORDS), 'footage': 'card',
                                            'visualStyle': 'editorial_portrait', 'mood': 'story'}]}
            with self.assertRaises(ValueError) as e:
                check_plan(plan, words, set())
            self.assertIn('cutout', str(e.exception))

    def test_compile_refuses_a_dirty_or_greyscale_cutout(self):
        # A ragged, ghosting or luminance-only mask is exactly what the style must not ship.
        with tempfile.TemporaryDirectory() as td:
            p, j, words = project(td)
            plan = {'version': 7, 'beats': [{'start': 0, 'end': len(WORDS), 'footage': 'cutout',
                                            'visualStyle': 'editorial_portrait', 'mood': 'story'}]}
            with self.assertRaises(ValueError) as e:
                compile_plan(p, j, words, plan, 'cutout')
            self.assertIn('cleaned cut-out', str(e.exception))
        with tempfile.TemporaryDirectory() as td:
            p, j, words = project(td, meta={'color': True, 'clean': False})
            plan = {'version': 7, 'beats': [{'start': 0, 'end': len(WORDS), 'footage': 'cutout',
                                            'visualStyle': 'editorial_portrait', 'mood': 'story'}]}
            with self.assertRaises(ValueError) as e:
                compile_plan(p, j, words, plan, 'cutout')
            self.assertIn('cleaned cut-out', str(e.exception))

    def test_audit_rejects_a_portrait_scene_that_lost_its_cutout(self):
        with tempfile.TemporaryDirectory() as td:
            p, j, words = project(td, meta={'color': True, 'clean': True})
            plan = {'version': 7, 'beats': [{'start': 0, 'end': len(WORDS), 'footage': 'cutout',
                                            'visualStyle': 'editorial_portrait', 'mood': 'story'}]}
            compile_plan(p, j, words, plan, 'cutout')
            j['scenes'][0]['footage'] = 'card'
            self.assertFalse(audit(p, j, words))
            report = json.loads((p / 'director-audit.json').read_text())
            self.assertTrue(any('needs the prepared cutout' in i for i in report['issues']))

    def test_cutout_edges_fade_instead_of_ending_in_a_straight_line(self):
        from common import cutout_edge_ramp
        ramp = cutout_edge_ramp(400, 200)
        self.assertEqual(ramp.shape, (400, 200))
        self.assertEqual(float(ramp[200, 100]), 1.0, 'the middle stays fully opaque')
        self.assertEqual(float(ramp[200, 0]), 0.0, 'the source border itself is transparent')
        self.assertEqual(float(ramp[0, 100]), 0.0)
        self.assertEqual(float(ramp[-1, 100]), 0.0)
        self.assertLess(float(ramp[200, 8]), .5)
        self.assertGreater(float(ramp[200, 30]), .9)

    def test_existing_styles_keep_their_own_page_and_behaviour(self):
        with tempfile.TemporaryDirectory() as td:
            p, j, words = project(td, masks=False)
            plan = {'version': 7, 'beats': [{'start': 0, 'end': len(WORDS), 'footage': 'card',
                                            'visualStyle': 'editorial_motion', 'mood': 'story'}]}
            scenes = compile_plan(p, j, words, plan, 'card')
            self.assertEqual(scenes[0]['bg'], 'cream')
            self.assertNotIn('headTop', scenes[0])
            self.assertNotIn('captionZone', scenes[0])
            self.assertTrue(audit(p, j, words))


if __name__ == '__main__':
    unittest.main()
