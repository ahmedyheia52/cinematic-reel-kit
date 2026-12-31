import unittest,json,tempfile,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'scripts'))
from director import WORLD_PROFILES,WORLD_ALIASES,WORLD_PROPS,compile_plan,props_catalog, audit
from test_visual_v6 import fixture
class WorldsV7(unittest.TestCase):
    def test_profiles_and_replacements(self):
        self.assertEqual(len(WORLD_PROPS),75)
        self.assertEqual(set(props_catalog()),set(WORLD_PROFILES))
        self.assertEqual(len(set(x['grade'] for x in WORLD_PROFILES.values())),8)
        self.assertEqual(len(WORLD_ALIASES),3)
        self.assertTrue(set(WORLD_ALIASES.values()) <= WORLD_PROPS)
        self.assertFalse(set(WORLD_ALIASES)&WORLD_PROPS)
        for file in ('props.js','natural3d.js'):
            s=(ROOT/'engine'/file).read_text()
            self.assertNotIn('sculptHand',s);self.assertNotIn('handModel',s)
    def test_legacy_alias_migrates_and_neutral_grade_inherits(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);j,rows=fixture(p)
            plan={'version':7,'beats':[{'start':0,'end':4,'footage':'card'},
                {'start':4,'end':9,'prop':'prayer_hands'}, {'start':9,'end':len(rows),'prop':'wheat_growth'}]}
            sc=compile_plan(p,j,rows,plan,'card')
            self.assertEqual(sc[1]['prop'],'prayer_window');self.assertEqual(sc[1]['visual'],'world')
            self.assertEqual(sc[0]['grade'],sc[1]['grade'])
            self.assertEqual(sc[2]['grade'],WORLD_PROFILES['wheat_growth']['grade'])
            self.assertEqual(j['paletteMode'],'auto_scene')
            self.assertTrue(audit(p,j,rows))
    def test_brand_kept(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);j,rows=fixture(p)
            j['palette']={'accent':'#123456','dark':'#222222'}
            original=j['palette'].copy()
            sc=compile_plan(p,j,rows,{'version':7,'beats':[{'start':0,'end':len(rows),'prop':'shared_arch'}]},'card')
            self.assertEqual(j['palette'],original);self.assertEqual(j['paletteMode'],'brand')
if __name__=='__main__':unittest.main()
