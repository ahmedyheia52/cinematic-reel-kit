import importlib.util, json, os, sys, tempfile, subprocess, unittest, wave, hashlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from asr_consensus import *
from asr_engines import import_words, attempt
SCRIPT=Path(__file__).resolve().parents[1]/'scripts'/'transcribe.py'

def ws(text,times=None,offset=0):
    tokens=text.split()
    return sanitize([dict(word=w,start=(times[i] if times else i*.4)+offset,end=(times[i] if times else i*.4)+offset+.23,confidence=.9) for i,w in enumerate(tokens)],10)
def result(id,family,text,times=None,offset=0):
    return dict(id=id,family=family,status='ok',words=ws(text,times,offset))
def words(r):return [x[0] for x in r['words']]
class ConsensusTests(unittest.TestCase):
    def test_agreement_timing(self):
        r=reconcile([result('a','whisper','الصبر جميل'),result('b','vosk','الصبر جميل',offset=.10)],10)
        self.assertEqual(words(r),['الصبر','جميل']);self.assertEqual(r['word_review'],[]);self.assertAlmostEqual(r['words'][0][1],.050);self.assertFalse(r['verified'])
    def test_arabic_join(self):
        r=reconcile([result('a','whisper','والله كريم',[.2,.8]),result('b','vosk','و الله كريم',[.2,.3,.8])],10)
        self.assertEqual(words(r),['والله','كريم']);self.assertIn('split_join',r['decisions'][0]['reasons']);self.assertEqual(r['decisions'][0]['support_families'],['vosk','whisper'])
    def test_arabic_negation(self):
        r=reconcile([result('a','whisper','لا تيأس',[.1,.5]),result('b','vosk','تيأس',[.5]),result('a2','whisper','تيأس',[.5])],10)
        self.assertEqual(words(r),['لا','تيأس']);self.assertIn(0,r['word_review'])
    def test_same_family(self):
        r=reconcile([result('a','whisper','الصبر جميل'),result('a2','whisper','الصبر جميل')],10)
        self.assertEqual(r['engine_families'],['whisper']);self.assertEqual(r['word_review'],[0,1])
    def test_majority_replacement(self):
        r=reconcile([result('a','whisper','الصبر بعيد'),result('b','vosk','الصبر جميل'),result('c','other','الصبر جميل')],10)
        self.assertEqual(words(r),['الصبر','جميل']);self.assertIn('majority_replacement',r['decisions'][1]['reasons']);self.assertIn(1,r['word_review'])
    def test_no_single_insertion(self):
        r=reconcile([result('a','whisper','هذا خير',[.1,1]),result('b','vosk','هذا فيه خير',[.1,.5,1])],10)
        self.assertEqual(words(r),['هذا','خير']);self.assertTrue(any(d['selected']=='' and d['review'] for d in r['decisions']))
    def test_two_family_insertion(self):
        r=reconcile([result('a','whisper','هذا خير',[.1,1]),result('b','vosk','هذا فيه خير',[.1,.5,1]),result('c','other','هذا فيه خير',[.1,.5,1])],10)
        self.assertEqual(words(r),['هذا','فيه','خير']);self.assertTrue(any('majority_insertion' in d['reasons'] for d in r['decisions']))
    def test_repeated_word(self):
        r=reconcile([result('a','whisper','نعم نعم صحيح',[.1,2,3]),result('b','vosk','نعم صحيح',[2.05,3])],10)
        self.assertEqual(words(r),['نعم','نعم','صحيح']);self.assertIn(0,r['word_review']);self.assertNotIn(1,r['word_review'])
    def test_failure(self):
        bad=attempt('b','vosk','missing','independent',10,lambda: (_ for _ in ()).throw(FileNotFoundError('model missing')))
        self.assertEqual(bad['status'],'failed');r=reconcile([result('a','whisper','هذا خير'),bad],10);self.assertEqual(r['engine_families'],['whisper'])
        with self.assertRaises(ValueError):reconcile([bad],10)
    def test_uncertain_time(self):
        r=reconcile([result('a','whisper','هذا خير',[.1,1]),result('b','vosk','هذا خير',[.65,1])],10)
        self.assertIn('timing_disagreement',r['decisions'][0]['reasons'])
    def test_corrected_exact_text(self):
        r,b=rewrite_exact([['هذا',0.1],['بعيد',.8]],['هذا','خير'],1.5)
        self.assertEqual(r,[['هذا',.1],['خير',.8]]);self.assertEqual(b,[1])
    def test_last_frame(self):
        r=reconcile([result('a','whisper','خير',[.9998])],1.0);self.assertLess(r['words'][-1][1],1.0)
    def test_missing_end_estimated(self):
        self.assertEqual(sanitize([{'word':'خير','start':.1}],1)[0]['timing'],'estimated')
    def test_review_plan(self):
        r=reconcile([result('a','whisper','هذا بعيد'),result('b','vosk','هذا خير')],10);r['source_sha256']='example'
        p={'source_sha256':'example','transcript_sha256':r['transcript_sha256'],'decisions':[{'id':r['decisions'][1]['id'],'evidence':'audio_listened','text':'خير','starts':[.41]}]}
        c=apply_audio_review(r,p);self.assertEqual(words(c),['هذا','خير']);self.assertEqual(c['word_review'],[]);self.assertFalse(c['verified']);self.assertEqual(c['reviewed_decisions'],1)
        p['transcript_sha256']='bad'
        with self.assertRaises(ValueError):apply_audio_review(r,p)
class PipelineTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.p=Path(self.tmp.name)
        from policy_gate import acknowledge,CONFIRMATION
        acknowledge(self.p,CONFIRMATION) # synthetic fixture-only attestation
        with wave.open(str(self.p/'a.wav'),'wb') as f:
            f.setnchannels(1);f.setsampwidth(2);f.setframerate(16000);f.writeframes(b'\0\0'*16000*5)
        self.hash=hashlib.sha256((self.p/'a.wav').read_bytes()).hexdigest()
        (self.p/'project.json').write_text(json.dumps({'auto':{'frames':150,'fps':30,'speech':150,'total':150,'tail':0,'fpsFrac':'30','logo':False,'segs':[[0,150,0]]}}))
    def tearDown(self):self.tmp.cleanup()
    def candidate(self,id,family,text,hash=None):
        p=self.p/(id+'.json');p.write_text(json.dumps({'engine':id,'family':family,'source_sha256':hash or self.hash,'words':ws(text)},ensure_ascii=False));return p
    def read(self,name):return json.loads((self.p/name).read_text())
    def run_cli(self,*args,status=0):
        r=subprocess.run([sys.executable,str(SCRIPT),str(self.p),*map(str,args)],capture_output=True,text=True)
        self.assertEqual(r.returncode,status,r.stdout+'\n'+r.stderr);return r
    def test_end_to_end_import_review_and_mix(self):
        a=self.candidate('fixture_a','whisper','هذا بعيد')
        b=self.candidate('fixture_b','vosk','هذا خير')
        c=self.candidate('fixture_c','test-third-family','هذا خير')
        self.run_cli('--engines','','--import-candidate',a,'--import-candidate',b,'--require-two')
        r=self.read('asr/source/consensus.json');self.assertEqual(words(r),['هذا','بعيد'])
        self.assertGreater(len(r['review_windows']),0)
        for w in r['review_windows']:
            with wave.open(str(self.p/'asr/source'/w['clip']),'rb') as f:self.assertGreater(f.getnframes(),0)
        self.run_cli('--review-only','--import-candidate',c,'--require-two')
        r=self.read('asr/source/consensus.json');self.assertEqual(words(r),['هذا','خير']);self.assertEqual(len(r['engine_families']),3)
        # Synthetic fixture-only attestation: tests handling, not speech accuracy.
        p=self.p/'review.json';p.write_text(json.dumps({'source_sha256':self.hash,'transcript_sha256':r['transcript_sha256'],'decisions':[{'id':r['decisions'][-1]['id'],'evidence':'audio_listened','text':'خير','starts':[.41]}]},ensure_ascii=False))
        self.run_cli('--review-plan',p);self.assertTrue((self.p/'asr/source/previous-consensus.json').exists())
        r=self.read('asr/source/consensus.json');self.assertEqual(r['mode'],'audio_review_attested');self.assertFalse(r['verified'])
        # The unchanged director consumes V5 timed captions and exposes provenance.
        director=SCRIPT.with_name('director.py')
        for cmd in ('analyze','compile','audit'):
            proc=subprocess.run([sys.executable,str(director),str(self.p),cmd],capture_output=True,text=True)
            self.assertEqual(proc.returncode,0,proc.stdout+proc.stderr)
        analysis=self.read('analysis.json');self.assertEqual(analysis['transcription_status']['mode'],'audio_review_attested')
        source={f:(self.p/f).read_bytes() for f in ['words.json','word_review.json','transcription_status.json','asr/source/consensus.json']}
        (self.p/'check.wav').write_bytes((self.p/'a.wav').read_bytes())
        self.run_cli('--file','check.wav','--engines','','--import-candidate',a,'--import-candidate',b)
        self.assertEqual(len(list((self.p/'asr').glob('check-*/mix-comparison.json'))),1)
        for f,data in source.items():self.assertEqual((self.p/f).read_bytes(),data)
    def test_hash_and_single_fallback(self):
        a=self.candidate('fixture_a','whisper','هذا خير')
        b=self.candidate('fixture_b','whisper-large-v3','هذا خير')
        self.run_cli('--engines','','--import-candidate',a,'--import-candidate',b,'--require-two',status=2)
        self.assertEqual(self.read('transcription_status.json')['families'],['whisper'])
        bad=self.candidate('fixture_bad','vosk','هذا خير',hash='bad')
        self.run_cli('--review-only','--import-candidate',bad,status=1)
    def test_supplied_srt(self):
        p=self.p/'captions.srt';p.write_text('1\n00:00:00,200 --> 00:00:01,500\nهذا خير\n')
        self.run_cli('--srt',p)
        self.assertEqual(self.read('words.json')[0][0],'هذا');self.assertEqual(self.read('word_review.json'),[0,1])
if __name__=='__main__':unittest.main()
