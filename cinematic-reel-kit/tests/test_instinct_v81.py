import json,os,subprocess,sys,tempfile,time,unittest
from pathlib import Path
from unittest.mock import patch
from PIL import Image,ImageChops
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from runtime_budget import policy,Monitor
from render_cache import prune_cache,digest
from asr_runtime import run_isolated
from common import sheet,bounded_cmd

class InstinctTests(unittest.TestCase):
    def test_policy(self):
        p=policy({'cpu':2,'memory_bytes':2*1024**3},'auto')
        self.assertTrue(p['low_memory']);self.assertEqual(p['cpu_threads'],2)
        self.assertEqual(p['browser_workers'],1);self.assertLessEqual(p['frame_batch'],2)
        self.assertFalse(policy({'cpu':12,'memory_bytes':12*1024**3},'auto')['low_memory'])
        self.assertTrue(policy({'cpu':12,'memory_bytes':12*1024**3},'instinct')['low_memory'])
    def test_prune_only_old_renderer_output(self):
        with tempfile.TemporaryDirectory() as d:
            d=Path(d);old='a'*64;current='b'*64
            for key in (old,current):
                (d/(key+'.mp4')).write_bytes(b'x'*100)
                (d/(key+'.json')).write_text('{}')
            (d/'real-video.mp4').write_bytes(b'x'*100)
            report=prune_cache(d,{current},100)
            self.assertEqual(report['removed_stale_chunks'],1)
            self.assertTrue((d/(current+'.mp4')).exists())
            self.assertTrue((d/'real-video.mp4').exists())
            self.assertFalse((d/(old+'.mp4')).exists())
    def test_asr_exact_input_cache_and_failure(self):
        with tempfile.TemporaryDirectory() as d:
            d=Path(d);model=d/'model';model.mkdir();(model/'data').write_bytes(b'a')
            q={'engine':'whisper','model':str(model),'duration':2,'lang':'ar','threads':2,'hint':None,'path':str(d/'input.wav')}
            synthetic={'id':'whisper','family':'whisper','model':'model','variant':'primary','status':'ok','words':[{'word':'الصبر','start':0,'end':1}]}
            # Test fixture only: no speech-recognition quality is inferred.
            def fake(cmd):
                Path(cmd[-1]).write_text(json.dumps(synthetic))
                return subprocess.CompletedProcess(cmd,0)
            with patch('asr_runtime.subprocess.run',side_effect=fake) as run:
                self.assertFalse(run_isolated(q,d,'hash1')['cache_hit'])
                self.assertTrue(run_isolated(q,d,'hash1')['cache_hit'])
                self.assertEqual(run.call_count,1)
                run_isolated(q,d,'hash2');self.assertEqual(run.call_count,2)
                run_isolated(q,d,'hash2',fresh=True);self.assertEqual(run.call_count,3)
                (model/'data').write_bytes(b'bigger')
                run_isolated(q,d,'hash2');self.assertEqual(run.call_count,4)
            with patch('asr_runtime.subprocess.run',return_value=subprocess.CompletedProcess([], -9)):
                r=run_isolated(q,d,'hash3')
                self.assertEqual(r['status'],'failed');self.assertEqual(r['words'],[])
    def test_sheet_pixel_equivalence(self):
        with tempfile.TemporaryDirectory() as d:
            d=Path(d);files=[]
            for k in range(8):
                f=d/f'{k}.png';Image.new('RGBA' if k%2 else 'RGB',(270,480),(40,50,60,120) if k%2 else (40,50,60)).save(f);files.append(f)
            sheet(files,d/'new.jpg',4,100)
            # V8 reference implementation.
            I=[(lambda x:Image.alpha_composite(Image.new("RGBA",x.size,(15,120,78,255)),x).convert("RGB") if x.mode=="RGBA" else x.convert("RGB"))(Image.open(f)) for f in files]
            h=round(I[0].height*100/I[0].width);S=Image.new("RGB",(4*106,2*(h+6)),"white")
            for k,x in enumerate(I):S.paste(x.resize((100,h)),(k%4*106+3,k//4*(h+6)+3))
            S.save(d/'old.jpg',quality=88)
            self.assertEqual((d/'new.jpg').read_bytes(),(d/'old.jpg').read_bytes())
    def test_monitor(self):
        with Monitor() as m:time.sleep(.03)
        self.assertGreaterEqual(m.report()['seconds'],0)
    def test_real_ffmpeg_budget(self):
        with tempfile.TemporaryDirectory() as d:
            dest=Path(d)/'a.wav'
            subprocess.run(bounded_cmd(['ffmpeg','-v','error','-y','-f','lavfi','-i','anullsrc=r=48000:cl=mono','-t','.5'.replace('.5','0.5'),str(dest)]),check=True)
            self.assertTrue(dest.stat().st_size>100)
if __name__=='__main__':unittest.main()
