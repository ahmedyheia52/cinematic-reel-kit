import sys, unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import palette_from_video as pfv


def field(blocks, size=60):
    """Synthetic frames: [(share, (r,g,b))] laid out as flat colour bands."""
    rows = []
    for share, colour in blocks:
        rows.append(np.tile(np.array(colour, np.float32), (int(size * size * share), 1)))
    return np.concatenate(rows).reshape(-1, 3)


class PaletteFromVideoTests(unittest.TestCase):
    def test_accent_comes_from_the_pixels_not_a_fixed_colour(self):
        out = pfv.dominant_palette(field([(.5, (246, 238, 218)), (.3, (175, 22, 45)), (.2, (30, 25, 25))]))
        self.assertEqual(out['accent'], '#AF162D')
        self.assertEqual(out['page'], '#F6EEDA')

    def test_a_different_video_gets_a_different_accent(self):
        out = pfv.dominant_palette(field([(.5, (240, 244, 240)), (.3, (13, 116, 87)), (.2, (10, 20, 16))]))
        self.assertEqual(out['accent'], '#0D7457')

    def test_result_is_deterministic_and_reports_every_colour(self):
        px = field([(.4, (243, 237, 223)), (.4, (200, 16, 46)), (.2, (20, 18, 18))])
        a, b = pfv.dominant_palette(px), pfv.dominant_palette(px)
        self.assertEqual(a, b)
        for c in a['clusters']:
            self.assertRegex(c['color'], r'^#[0-9A-F]{6}$')
        self.assertEqual(a['colors'], a['accent'] + ',' + a['page'])
        self.assertAlmostEqual(sum(c['weight'] for c in a['clusters']), 1.0, places=3)

    def test_prepared_frames_are_read_before_the_source(self):
        import cv2, tempfile
        with tempfile.TemporaryDirectory() as td:
            p = Path(td)
            (p / 'q').mkdir()
            frame = np.zeros((96, 54, 3), np.uint8)
            frame[:, :] = (218, 238, 246)          # BGR cream
            frame[30:, :] = (45, 22, 175)          # BGR crimson
            for i in range(3):
                cv2.imwrite(str(p / 'q' / f'{i}.jpg'), frame)
            frames = pfv.read_frames(p, count=3)
            self.assertEqual(len(frames), 3)
            out = pfv.dominant_palette(np.concatenate([f.reshape(-1, 3) for f in frames]))
            r, g, b = (int(out['accent'][i:i + 2], 16) for i in (1, 3, 5))
            self.assertLessEqual(abs(r - 175) + abs(g - 22) + abs(b - 45), 9, 'JPEG may shift the colour slightly')


if __name__ == '__main__':
    unittest.main()
