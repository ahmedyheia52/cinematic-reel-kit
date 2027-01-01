import sys, json, tempfile, unittest, subprocess, wave, math, shutil
from pathlib import Path
from collections import Counter
from PIL import Image
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from director import analyze,compile_plan,audit,check_plan,props_catalog, fallback,encode
from visual_director import safe_mode,plan_v6,library_match,speech_features,visual_evidence,Memory
from broll import prepare,load_catalog
from quality_control import repair_layout
def fixture(p,seconds=18,fps=12):
    n=seconds*fps
    j={'auto':{'fps':fps,'fpsFrac':str(fps),'speech':n,'frames':n,'total':n,'tail':0,'segs':[[0,n,0]],'logo':False},'palette':{},'src':'src.mp4','scenes':[]}
    words=['الصبر جميل وفيه خير','الابتلاء يحتاج صبر وثبات وعسر','نور وأمل وفرج ورحمة','الحمد لله والدعاء']
    rows=[]
    for i,t in enumerate(words):
        for k,w in enumerate(t.split()):rows.append({'i':len(rows),'word':w+('،' if k==len(t.split())-1 else ''),'at':i*4+.2+k*.65})
    (p/'words.json').write_text(json.dumps([[r['word'],r['at']] for r in rows],ensure_ascii=False))
    (p/'project.json').write_text(json.dumps(j))
    return j,rows
class VisualTests(unittest.TestCase):
    def test_safe_footage(self):
        good={'source_dimensions':{'w':720,'h':1280},'face_detector':True,'samples':[{'at':1,'face':{'w':.3,'y':.13,'h':.22},'sharp_proxy':80,'brightness':100,'cutout':{'plausible':True}}]}
        self.assertEqual(safe_mode(good,0,3,'auto')[0],'full')
        self.assertEqual(safe_mode(good,0,3,'card')[0],'card')
        self.assertEqual(safe_mode(good,0,3,'cutout',approved=True)[0],'cutout')
        self.assertEqual(safe_mode({},0,3,'auto')[0],'card')
        good['samples'][0]['face']['y']=.6
        self.assertEqual(safe_mode(good,0,3,'auto')[0],'card')
    def test_fallback_and_preserve_words(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);j,rows=fixture(p);info=analyze(p,j,rows);plan=fallback(info,'auto')
            self.assertEqual(plan['version'],6);self.assertEqual(plan['beats'][0]['footage'],'card')
            self.assertEqual(plan['beats'][-1]['footage'],'card')
            original=j['auto'].copy();sc=compile_plan(p,j,rows,plan,'auto')
            self.assertTrue(audit(p,j,rows));self.assertEqual(original,j['auto'])
            self.assertEqual([w for s in sc for l in s['lines'] for w in l['t'].split()],[encode(r) for r in rows])
            self.assertTrue((p/'director-qc.json').is_file())
    def test_composite_and_cutout_fallback(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);j,rows=fixture(p);n=len(rows)
            if not shutil.which('ffmpeg'):self.skipTest('ffmpeg missing')
            v=p/'fixture.mp4'
            subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','testsrc2=size=180x320:rate=4:duration=6','-c:v','libx264','-pix_fmt','yuv420p',str(v)],check=True)
            c={'id':'rain','file':str(v),'source':'synthetic test pattern','license':'original synthetic fixture only','permission':True,'tags':['رحمة','مطر'],'moods':['hope'],'duration':5}
            (p/'manifest.json').write_text(json.dumps({'clips':[c]},ensure_ascii=False));prepare(p,p/'manifest.json')
            plan={'version':6,'beats':[{'start':0,'end':4,'broll':'rain','footage':'cutout','composite':'speaker_cutout','overlay':'light_leak','camera':'truck_left','transition':'hard_cut'},
            {'start':4,'end':n,'footage':'full','speakerShot':'slow_push','transition':'film_burn','transitionBias':'lead','textMotion':'word_highlight'}]}
            sc=compile_plan(p,j,rows,plan,'cutout');self.assertEqual(sc[0]['footage'],'card')
            self.assertEqual(sc[0]['composite'],'speaker_card');self.assertNotIn('overlay',sc[0]);self.assertEqual(sc[1]['transition']['before'],.67)
            self.assertTrue(audit(p,j,rows))
            self.assertEqual(j['editing']['version'],7)
    def test_bad_layers_rejected(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);j,rows=fixture(p)
            for extra in ({'prop':'tree_storm','footage':'card'},{'broll':'no_such_asset'},{'prop':'tree_storm','footage':'full','composite':'speaker_card'},{'footage':'card','overlay':'invalid'}):
                with self.assertRaises(ValueError):check_plan({'beats':[{'start':0,'end':len(rows),**extra}]},rows,props_catalog())
    def test_no_semantic_metaphor_for_uncertain(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);j,rows=fixture(p);(p/'word_review.json').write_text(json.dumps(list(range(len(rows)))))
            info=analyze(p,j,rows);plan=fallback(info,'auto')
            self.assertTrue(all('footage' in b and 'prop' not in b and 'broll' not in b for b in plan['beats']))
    def test_local_prosody_and_frame_metrics(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);j,rows=fixture(p)
            (p/'q').mkdir()
            for n in (0,215):Image.new('RGB',(1080,1920),(95,95,95)).save(p/'q'/f'{n}.jpg')
            with wave.open(str(p/'a.wav'),'wb') as f:
                import struct
                f.setparams((1,2,16000,0,'NONE','not compressed'));f.writeframes(b''.join(struct.pack('<h',int(3000*math.sin(i*math.tau*160/16000))) for i in range(16000)))
            r=speech_features(p,rows,1);self.assertTrue(r['available']);self.assertAlmostEqual(r['windows'][0]['pitch_hz'],160,delta=25)
            r=visual_evidence(p,j);self.assertTrue(r['available']);self.assertEqual(len(r['samples']),2);self.assertEqual(r['samples'][0]['sharp_proxy'],0)
    def test_layout_repair_retains_text_timing(self):
        j={'scenes':[{'lines':[{'t':'هذا@0.1 خير@0.4','role':'accent','s':150}],'at':0}]}
        repair=repair_layout(j,[{'i':1,'warn':['text shrunk to 60%: shorten or split the scene']}]);self.assertTrue(repair)
        self.assertLess(j['scenes'][0]['lines'][0]['s'],150);self.assertEqual(j['scenes'][0]['lines'][0]['t'],'هذا@0.1 خير@0.4')
    def test_memory_avoids_repeated_prop(self):
        m=Memory();self.assertEqual(m.choose_prop(['a','b']),'a');m.remember({'prop':'a','transition':'hard_cut'},0);self.assertEqual(m.choose_prop(['a','b']),'b')
    def test_authorized_broll_decode_and_compile(self):
        if not shutil.which('ffmpeg'):self.skipTest('ffmpeg missing')
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);j,rows=fixture(p,seconds=18);v=p/'fixture.mp4'
            subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','testsrc2=size=180x320:rate=4:duration=6','-c:v','libx264','-pix_fmt','yuv420p',str(v)],check=True)
            c={'id':'rain','file':str(v),'source':'synthetic test pattern','license':'original synthetic fixture only','permission':True,'tags':['رحمة','مطر'],'moods':['hope'],'duration':5}
            mf=p/'manifest.json';mf.write_text(json.dumps({'clips':[c]},ensure_ascii=False))
            cat=prepare(p,mf);self.assertIn('rain',cat);self.assertEqual(cat['rain']['frames'],20);self.assertEqual(load_catalog(p),cat)
            self.assertEqual(library_match(cat,'هذه رحمة','hope',3,Counter()),'rain')
            self.assertIsNone(library_match(cat,'هذه رحمة','hope',8,Counter()))
            plan={'version':6,'beats':[{'start':0,'end':4,'broll':'rain','footage':'card','composite':'speaker_card','transition':'hard_cut'},{'start':4,'end':len(rows),'footage':'card','transition':'dust_reveal'}]}
            sc=compile_plan(p,j,rows,plan,'card');self.assertEqual(sc[0]['broll'],'rain');self.assertEqual(sc[0]['composite'],'speaker_card');self.assertTrue(audit(p,j,rows))
            (p/'broll'/'rain'/'0.jpg').unlink();self.assertFalse(audit(p,j,rows))
            mf.write_text(json.dumps({'clips':[{**c,'permission':False}]}));self.assertRaises(ValueError,prepare,p,mf)
if __name__=='__main__':unittest.main()
