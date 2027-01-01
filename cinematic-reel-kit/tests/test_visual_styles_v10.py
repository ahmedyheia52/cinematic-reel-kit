import sys,unittest,tempfile,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from visual_styles_v10 import classify_style,validate_style,STYLES
from director import compile_plan,audit

class VisualStylesV10Tests(unittest.TestCase):
    def test_editorial_is_contextual_not_default(self):
        neutral=classify_style('كلام عام عن موضوع مهم')['style']
        editorial=classify_style('دي كانت سنة واحدة وبعدها بدأت مرحلة جديدة في القصة','story')['style']
        self.assertNotEqual(neutral,'editorial_motion')
        self.assertIn(editorial,STYLES)
        self.assertEqual(editorial,'editorial_motion')
    def test_infographic_for_comparison_and_numbers(self):
        x=classify_style('نسبة الأرقام مقارنة أكثر وأقل','neutral',purpose='comparison')
        self.assertEqual(x['style'],'infographic_motion')
    def test_direct_address_can_select_speaker(self):
        x=classify_style('أنا أقولك اسمع وركز بص لي','neutral',purpose='direct_address')
        self.assertEqual(x['style'],'speaker_focus')
    def test_host_can_choose_hybrid_and_validate(self):
        self.assertTrue(validate_style('hybrid'))
        self.assertFalse(validate_style('magic_ai'))
    def test_scores_and_reason_are_explainable(self):
        x=classify_style('قصة قبل وبعد سنة','story')
        self.assertIn('scores',x);self.assertIn('reason',x)

    def test_director_compiles_and_audits_explicit_style(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)
            words=[{'i':i,'word':w,'at':i*.45} for i,w in enumerate(['دي','كانت','سنة','واحدة','وبعدها','بدأت','مرحلة','جديدة'])]
            j={'auto':{'fps':30,'speech':120,'frames':120,'segs':[[0,120,0]],'tail':0},'scenes':[],'palette':{}}
            plan={'version':7,'beats':[{'start':0,'end':8,'footage':'card','visualStyle':'editorial_motion','mood':'story'}]}
            scenes=compile_plan(p,j,words,plan,'card')
            self.assertEqual(scenes[0]['visualStyle'],'editorial_motion')
            self.assertTrue(audit(p,j,words))
            report=json.loads((p/'director-audit.json').read_text())
            self.assertEqual(report['visual_styles'],{'editorial_motion':1})

if __name__=='__main__':unittest.main()
