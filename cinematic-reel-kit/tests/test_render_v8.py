import base64, io, json, subprocess, sys, tempfile, unittest
from fractions import Fraction
from pathlib import Path
from PIL import Image
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from render_cache import *
from render import encode

def timeline():
    return [{'i':i+1,'exactStart':i*10,'exactEnd':(i+1)*10,
             'transitionBefore':.4 if i else 0,'transitionAfter':.5 if i else 0}
            for i in range(3)]
class CacheTests(unittest.TestCase):
    def test_partition_and_dependencies(self):
        I=timeline();s=[{'prop':'a'},{'prop':'b'},{'prop':'c'}];F=Fraction(30000,1001)
        C=chunks(I,s,900,F,'base','final',['runtime'])
        self.assertEqual(C[0]['a'],0);self.assertEqual(C[-1]['b'],900)
        self.assertTrue(all(x['b']==y['a'] for x,y in zip(C,C[1:])))
        changed=[*s];changed[1]={'prop':'d'}
        D=chunks(I,changed,900,F,'base','final',['runtime'])
        self.assertEqual(C[0]['key'],D[0]['key'])
        self.assertNotEqual(C[1]['key'],D[1]['key']) # transition into edited scene
        self.assertNotEqual(C[2]['key'],D[2]['key'])
        self.assertNotEqual(C[4]['key'],D[4]['key']) # transition out
        self.assertEqual(C[-1]['key'],D[-1]['key'])
        self.assertNotEqual(C[0]['key'],chunks(I,s,900,F,'base','draft',['runtime'])[0]['key'])
        self.assertNotEqual(C[0]['key'],chunks(I,s,900,F,'base','final',['new-runtime'])[0]['key'])
    def test_chunk_seconds_setting(self):
        import os
        I=timeline();s=[{'prop':'a'},{'prop':'b'},{'prop':'c'}];F=Fraction(30000,1001)
        previous=os.environ.pop('REELKIT_CHUNK_SECONDS',None)
        try:
            default=chunks(I,s,900,F,'base','final',['runtime'])
            self.assertEqual(chunk_seconds(),6.0)
            self.assertEqual(default,chunks(I,s,900,F,'base','final',['runtime'],6))
            os.environ['REELKIT_CHUNK_SECONDS']='1'
            self.assertEqual(chunk_seconds(),1.0)
            fine=chunks(I,s,900,F,'base','final',['runtime'])
            self.assertGreater(len(fine),len(default))
            self.assertEqual(fine[0]['a'],0);self.assertEqual(fine[-1]['b'],900)
            self.assertTrue(all(x['b']==y['a'] for x,y in zip(fine,fine[1:])))
            self.assertEqual(chunk_seconds(3),3.0)  # explicit argument still wins
            for bad in ('0','-1','abc',''):
                os.environ['REELKIT_CHUNK_SECONDS']=bad
                self.assertEqual(chunk_seconds(),6.0) if bad=='' else self.assertRaises(ValueError,chunk_seconds)
        finally:
            os.environ.pop('REELKIT_CHUNK_SECONDS',None)
            if previous is not None:os.environ['REELKIT_CHUNK_SECONDS']=previous
    def test_cpu_budget(self):
        self.assertEqual(worker_count('auto',{'cpu':1,'memory_bytes':512*1024**2}),1)
        self.assertEqual(worker_count('auto',{'cpu':16,'memory_bytes':16*1024**3}),2)
        self.assertEqual(worker_count('4',{'cpu':2,'memory_bytes':16*1024**3}),1)
        self.assertEqual(worker_count('4',{'cpu':16,'memory_bytes':8*1024**3}),4)
    def test_lock(self):
        with tempfile.TemporaryDirectory() as d:
            with project_lock(d):
                with self.assertRaises(RuntimeError):
                    with project_lock(d):pass
    def test_actual_ffmpeg_fractional_and_corruption(self):
        # Real encoder, checkpoint and final mux, mocked browser frames only.
        class Frames:
            def evaluate(self,js,ns):
                result=[]
                for n in ns:
                    b=io.BytesIO();Image.new('RGB',(1080,1920),(n*12%255,45,83)).save(b,'JPEG',quality=94)
                    result.append('data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode())
                return result
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp);fps='30000/1001';C=[{'key':'a','a':0,'b':7},{'key':'b','a':7,'b':15},{'key':'c','a':15,'b':22}]
            for c in C:
                f=d/'tmp.mp4';encode(Frames(),{'fpsFrac':fps},c['a'],c['b'],f,'final',1)
                commit(d,c,f,'final',fps);self.assertTrue(get_valid(d,c,'final',fps))
                self.assertIsNone(get_valid(d,c,'draft',fps))
            (d/'parts.txt').write_text(concat_manifest([c['key']+'.mp4' for c in C],C,fps))
            subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','anullsrc=r=48000:cl=mono','-t','1',str(d/'mix.wav')],check=True)
            subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',str(d/'parts.txt'),'-i',str(d/'mix.wav'),'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-af','apad','-shortest','-movflags','+faststart',str(d/'final.mp4')],check=True)
            verify(d/'final.mp4',22,'final',fps,audio=True)
            pts=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v','-show_frames','-show_entries','frame=best_effort_timestamp','-of','json',str(d/'final.mp4')]))['frames']
            # The MP4 concat demuxer may round sub-millisecond timestamps;
            # decoded frames must nonetheless have monotonic, nearly uniform PTS.
            ticks=[int(x['best_effort_timestamp']) for x in pts]
            self.assertEqual(len(ticks),22)
            self.assertTrue(all(abs(b-a-1001)<=1 for a,b in zip(ticks,ticks[1:])),ticks)
            with open(d/'b.mp4','ab') as f:f.write(b'corrupt')
            self.assertIsNone(get_valid(d,C[1],'final',fps))
            self.assertIsNotNone(get_valid(d,C[0],'final',fps))
if __name__=='__main__':unittest.main()
