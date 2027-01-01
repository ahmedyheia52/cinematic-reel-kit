import sys,tempfile,unittest,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from typography import group_ranges,caption_lines,line_ranges
from director import encode,compile_plan,check_plan,props_catalog,audit
from typography_cache import cached_plan,save_plan,LAYOUT_REVISION

def rows(text,times=None):
    return [{'i':i,'word':w,'at':(times[i] if times else round(i*.35,3))} for i,w in enumerate(text.split())]
class Typography(unittest.TestCase):
    def test_punctuation_preserved(self):
        r=rows('إنَّ الأمرَ واضحٌ، فلا تيأس؟ ثم تذكَّر الخير')
        L=caption_lines(r,0,len(r),{'focusWord':5},encode,scene_end=4)
        self.assertEqual([w for l in L for w in l['t'].split()],[encode(w) for w in r])
        self.assertEqual(group_ranges(r,0,len(r)),[(0,3),(3,5),(5,8)])
        self.assertEqual(sum(l['emphasis'] is not None for l in L),1)
    def test_gap_and_indexed_break(self):
        r=rows('one two three four five six',[0,.2,.5,1.8,2,2.2])
        self.assertEqual(group_ranges(r,0,6,[5]),[(0,3),(3,5),(5,6)])
    def test_silence_hold(self):
        r=rows('كلام ثم كلام',[0,.2,2])
        L=caption_lines(r,0,3,{},encode,[(.55,1.9)],3)
        self.assertAlmostEqual(L[0]['out'],.87)
        self.assertEqual(L[-1]['group'],1)
    def test_emphasis_compiles_in_the_accent_role(self):
        r=rows('نستطيع أن نحافظ على الكلام كاملا دون تغيير')
        L=caption_lines(r,0,len(r),{'emphasisWords':[3]},encode)
        acc=[l for l in L if l['role']=='accent']
        self.assertEqual(len(acc),1)
        self.assertTrue(any(w.split('@')[0].replace('＿','_')==r[3]['word'] for w in acc[0]['t'].split()))
        self.assertNotIn('s',acc[0])
        self.assertTrue(all(l.get('s')==112 for l in L if l['role']=='mid'))
    def test_two_lines_and_connector(self):
        r=rows('نستطيع أن نحافظ على الكلام كاملا دون تغيير')
        L=caption_lines(r,0,len(r),{'emphasisWords':[0,3,6]},encode)
        self.assertEqual([w for l in L for w in l['t'].split()],[encode(w) for w in r])
        for g in {l['group'] for l in L}:self.assertLessEqual(sum(l['group']==g for l in L),2)
        self.assertTrue(all(l['typography']==9 for l in L))
    def test_cache_reuses_and_invalidates(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp);kit=p/'kit';kit.mkdir();j={'scenes':[{'lines':[]}],'typography':{'mode':'adaptive'}}
            (p/'project.json').write_text(json.dumps(j))
            zone={'zone':{'x':84,'y':300,'w':912,'h':420}}
            save_plan(p,j,kit,[zone]);self.assertIsNotNone(cached_plan(p,j,kit))
            (p/'project.json').write_text(json.dumps({'different':True}));self.assertIsNone(cached_plan(p,j,kit))
    def test_cache_revision_crop_asset_font_and_project(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp);kit=p/'kit';(kit/'vendor'/'fonts').mkdir(parents=True)
            font=kit/'vendor'/'fonts'/'test.woff2';font.write_bytes(b'font A')
            q=p/'q';q.mkdir();asset=q/'0.jpg';asset.write_bytes(b'frame A')
            j={'auto':{'card':[0,60,1080,1150]},'scenes':[{'footage':'card','cardPlacement':'top'}],'typography':{'mode':'adaptive'}}
            zone={'method':'card_geometry','zone':{'x':84,'y':1250,'w':912,'h':340}}
            report=save_plan(p,j,kit,[zone]);self.assertEqual(report['revision'],LAYOUT_REVISION)
            self.assertIsNotNone(cached_plan(p,j,kit))
            # In-memory changes cannot reuse a stale report even before save.
            j['auto']['card'][3]=900;self.assertIsNone(cached_plan(p,j,kit));j['auto']['card'][3]=1150
            self.assertIsNotNone(cached_plan(p,j,kit))
            report['revision']='old-v9';(p/'typography-layout.json').write_text(json.dumps(report))
            self.assertIsNone(cached_plan(p,j,kit))
            save_plan(p,j,kit,[zone]);asset.write_bytes(b'frame B');self.assertIsNone(cached_plan(p,j,kit))
            save_plan(p,j,kit,[zone]);font.write_bytes(b'font B');self.assertIsNone(cached_plan(p,j,kit))
            save_plan(p,j,kit,[zone]);j['scenes'][0]['cardPlacement']='bottom';(p/'project.json').write_text(json.dumps(j))
            self.assertIsNone(cached_plan(p,j,kit))
    def test_compiler_card_positions_and_styles(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp);r=rows('الصبر جميل في الشدة والأمل نور عند العسر والرحمة سبيل الخير دائما')
            n=144;j={'auto':{'fps':24,'fpsFrac':'24','speech':n,'frames':n,'total':n,'tail':0,'segs':[[0,n,0]]},'scenes':[]}
            (p/'project.json').write_text(json.dumps(j))
            beats=[{'start':0,'end':4,'footage':'card','mood':'reflection'},
                   {'start':4,'end':8,'footage':'card','mood':'reflection'},
                   {'start':8,'end':12,'footage':'card','cardPlacement':'middle','cardY':500,'typographyStyle':'statement'}]
            scene=compile_plan(p,j,r,{'beats':beats},'card')
            self.assertEqual([s['cardPlacement'] for s in scene],['bottom','top','middle'])
            self.assertEqual(scene[2]['cardY'],500)
            self.assertEqual([s['typographyStyle'] for s in scene],['quiet','cinematic','statement'])
            self.assertEqual(j['typography']['version'],9)
            self.assertTrue(audit(p,j,r))
            for key,value in [('cardPlacement','left'),('cardY',float('nan')),('typographyStyle','random')]:
                bad=[dict(b) for b in beats];bad[0][key]=value
                with self.assertRaises(ValueError):check_plan({'beats':bad},r,props_catalog())
if __name__=='__main__':unittest.main()
