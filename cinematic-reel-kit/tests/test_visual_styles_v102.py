import json, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from visual_styles_v10 import (STYLES, PAGE_STYLES, CUTOUT_STYLES, PORTRAIT_HEAD_TOP,
                               PORTRAIT_RADIUS_RATIO, PORTRAIT_DISC_ABOVE_HEAD,
                               classify_style, validate_style, portrait_zone)
from director import compile_plan, audit, check_plan

WORDS = ['دي', 'كانت', 'سنة', 'واحدة', 'وبعدها', 'بدأت', 'مرحلة', 'جديدة']


def project(tmp, masks=True):
    """A minimal prepared project: words, auto timeline and, optionally, real masks."""
    p = Path(tmp)
    frames = 60
    j = {'auto': {'fps': 30, 'speech': 60, 'frames': frames, 'segs': [[0, 60, 0]], 'tail': 0},
         'scenes': [], 'palette': {}}
    words = [{'i': i, 'word': w, 'at': round(i * .3, 3)} for i, w in enumerate(WORDS)]
    if masks:
        (p / 'p').mkdir(exist_ok=True)
        for n in range(frames):
            (p / 'p' / f'{n}.webp').write_bytes(b'RIFF')
        (p / 'head.json').write_text(json.dumps([[540.0, 900.0]] * frames))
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
            p, j, words = project(td)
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

    def test_audit_rejects_a_portrait_scene_that_lost_its_cutout(self):
        with tempfile.TemporaryDirectory() as td:
            p, j, words = project(td)
            plan = {'version': 7, 'beats': [{'start': 0, 'end': len(WORDS), 'footage': 'cutout',
                                            'visualStyle': 'editorial_portrait', 'mood': 'story'}]}
            compile_plan(p, j, words, plan, 'cutout')
            j['scenes'][0]['footage'] = 'card'
            self.assertFalse(audit(p, j, words))
            report = json.loads((p / 'director-audit.json').read_text())
            self.assertTrue(any('needs the prepared cutout' in i for i in report['issues']))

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
