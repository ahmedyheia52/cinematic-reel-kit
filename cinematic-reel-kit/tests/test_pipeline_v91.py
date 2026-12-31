import json,sys,tempfile,unittest,wave
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from manual_transcript import tokenize,seed_reference,chunks,validate_forced,align_project,review_project
from pipeline_guard import (PipelineError,register_imported_words,write_director_proof,validate_director,validate_typography,write_report)
from render_cache import digest
from director import phrase_ranges
from typography import group_ranges

class ManualTests(unittest.TestCase):
    def test_exact_arabic_no_sentence_contract(self):
        text='  إنَّ  الصبر،\n مش معناه الاستسلام ؟  \n لكن «  الثبات  » '
        self.assertEqual(tokenize(text),['إنَّ','الصبر،','مش','معناه','الاستسلام ؟','لكن','« الثبات »'])
        self.assertEqual(tokenize('الله الله مش لا'),['الله','الله','مش','لا'])
        with self.assertRaises(ValueError):tokenize('... ؟')
    def test_manual_punctuation_is_visible_not_a_boundary(self):
        rows=[{'i':i,'word':w,'at':i*.4,'input_punctuation_untrusted':True} for i,w in enumerate(['كلام،','مكمل؟','من','غير','فصل'])]
        self.assertEqual(phrase_ranges(rows,2.5),[[0,5]])
        self.assertEqual(group_ranges(rows,0,5),[(0,5)])
        self.assertEqual(rows[0]['word'],'كلام،')
    def test_reference_never_replaces_text(self):
        words=['مش','هنستسلم','أبداً']
        ref=[{'word':'مش','start':.2,'end':.4,'confidence':.9,'timing':'word'},
             {'word':'هنستسلم','start':.5,'end':1.1,'confidence':.9,'timing':'word'},
             {'word':'ابدا','start':1.2,'end':1.6,'confidence':.9,'timing':'word'}]
        seeds,info=seed_reference(words,ref,2)
        self.assertEqual(words,['مش','هنستسلم','أبداً']);self.assertEqual(info['matched'],3)
        self.assertEqual(len(seeds),3);self.assertTrue(info['reference_text_is_not_output'])
    def test_chunks_bounded_and_disjoint(self):
        seeds=[i*.4 for i in range(150)];c=chunks(seeds,65)
        self.assertEqual(c[0]['a'],0);self.assertEqual(c[-1]['b'],150)
        self.assertTrue(all(x['end']-x['start']<=28.5 for x in c))
        self.assertTrue(all(a['b']==b['a'] for a,b in zip(c,c[1:])))
        c=chunks([40,40.4,41],100);self.assertGreater(c[0]['start'],30);self.assertLess(c[0]['end'],50)
    def test_no_estimated_timing_published(self):
        words=['كلام','صحيح'];rows=[{'start':.2,'end':.4,'probability':.9},None]
        t,issues=validate_forced(words,rows,2)
        self.assertEqual(t,[.2,None]);self.assertEqual(issues[0]['index'],1)
        t,issues=validate_forced(words,[{'start':.2,'end':.4,'probability':.9},{'start':.2,'end':.4,'probability':.9}],2)
        self.assertTrue(issues);self.assertIn(None,t)
    def project(self,p):
        j={'auto':{'fps':24,'fpsFrac':'24','speech':48,'frames':48,'total':48,'tail':0,'segs':[[0,48,0]]},'scenes':[]}
        (p/'project.json').write_text(json.dumps(j))
        with wave.open(str(p/'a.wav'),'wb') as w:
            w.setparams((1,2,16000,0,'NONE','not compressed'));w.writeframes(b'\0\0'*32000)
    def test_manual_success_and_cache(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);self.project(p);f=p/'text.txt';f.write_text('كلام مصري صحيح')
            rows=[{'start':.2,'end':.4,'probability':.8},{'start':.6,'end':.8,'probability':.8},{'start':1.,'end':1.3,'probability':.8}]
            with patch('manual_transcript._whisper_align',return_value=(rows,[])):
                r=align_project(p,f,method='forced')
            self.assertEqual(r['alignment_status'],'success');self.assertEqual([x[0] for x in json.loads((p/'words.json').read_text())],['كلام','مصري','صحيح'])
            self.assertFalse(json.loads((p/'transcription_status.json').read_text())['verified'])
            with patch('manual_transcript._whisper_align',side_effect=AssertionError('cache should avoid model')):
                r=align_project(p,f,method='forced')
            self.assertTrue(r['cache_hit'])
    def test_partial_blocks_and_removes_stale_words(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);self.project(p);f=p/'text.txt';f.write_text('كلام ناقص')
            (p/'words.json').write_text('[['+'"قديم",0]]')
            rows=[{'start':.2,'end':.4,'probability':.8},None]
            with patch('manual_transcript._whisper_align',return_value=(rows,[])):
                r=align_project(p,f,method='forced')
            self.assertEqual(r['alignment_status'],'partial');self.assertEqual(r['unresolved_indices'],[1])
            self.assertFalse((p/'words.json').exists());self.assertFalse((p/'transcription_status.json').exists())
            self.assertTrue((p/'asr/manual/unresolved.json').exists())
    def test_host_audio_review_resolves_only_flagged_word(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);self.project(p);f=p/'text.txt';f.write_text('كلام ناقص')
            rows=[{'start':.2,'end':.4,'probability':.8},None]
            with patch('manual_transcript._whisper_align',return_value=(rows,[])):
                r=align_project(p,f,method='forced')
            plan=p/'review.json';plan.write_text(json.dumps({'source_sha256':r['source_sha256'],'manual_text_sha256':r['manual_text_sha256'],'decisions':[{'index':1,'start':.6,'end':.9,'evidence':'audio_listened'}]}))
            out=review_project(p,plan);self.assertEqual(out['alignment_status'],'success')
            self.assertEqual(json.loads((p/'words.json').read_text())[1],['ناقص',.6])
            status=json.loads((p/'transcription_status.json').read_text());self.assertTrue(status['review_attested']);self.assertFalse(status['verified'])

class GuardTests(unittest.TestCase):
    def fixture(self,p):
        from policy_gate import acknowledge,CONFIRMATION
        acknowledge(p,CONFIRMATION)
        j={'auto':{'fps':24,'fpsFrac':'24','speech':48,'frames':48,'total':48,'tail':0,'segs':[[0,48,0]]},
           'typography':{'version':9,'mode':'adaptive'},'editing':{'version':7},
           'scenes':[{'at':0,'footage':'full','speakerShot':'slow_push','lines':[{'t':'كلام@0.1 صحيح@0.5','s':112}]}]}
        (p/'project.json').write_text(json.dumps(j,ensure_ascii=False));w=p/'source.json';w.write_text(json.dumps([['كلام',.1],['صحيح',.5]],ensure_ascii=False));register_imported_words(p,w)
        plan=p/'director-plan-used.json';plan.write_text('{"beats":[]}');(p/'director-audit.json').write_text(json.dumps({'issues':[],'full_source':True}))
        return j,plan
    def test_missing_proof_and_typography_blocked(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);j,plan=self.fixture(p)
            with self.assertRaises(PipelineError):validate_director(p,j)
            write_director_proof(p,j,plan);validate_director(p,j)
            with self.assertRaises(PipelineError):validate_typography(p,j)
    def test_policy_ack_bound_to_director_proof(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);j,plan=self.fixture(p);write_director_proof(p,j,plan)
            ack=json.loads((p/'policy-read.json').read_text());ack['ack_id']='different-test-attestation'
            (p/'policy-read.json').write_text(json.dumps(ack))
            with self.assertRaisesRegex(PipelineError,'Policy acknowledgement changed'):validate_director(p,j)
    def test_handwritten_scene_and_null_typography_blocked(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);j,plan=self.fixture(p);write_director_proof(p,j,plan)
            j['scenes'][0]['lines'][0]['t']='كلام@0.1 غلط@0.5'
            with self.assertRaises(PipelineError):validate_director(p,j)
            j,plan=self.fixture(p);write_director_proof(p,j,plan);j['typography']=None
            with self.assertRaises(PipelineError):validate_director(p,j)
    def test_official_layout_mutations_only(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);j,plan=self.fixture(p);write_director_proof(p,j,plan)
            j['scenes'][0]['captionZone']={'x':80,'y':300,'w':900,'h':400};j['scenes'][0]['lines'][0]['s']=90
            j['scenes'][0]['footage']='card';j['scenes'][0]['speakerShot']='locked';validate_director(p,j)
            j['scenes'][0]['lines'][0]['s']=140
            with self.assertRaises(PipelineError):validate_director(p,j)
    def test_words_and_provenance_tamper_blocked(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);j,plan=self.fixture(p);write_director_proof(p,j,plan)
            (p/'words.json').write_text(json.dumps([['كلام',.1],['غير',.5]],ensure_ascii=False))
            with self.assertRaises(PipelineError):validate_director(p,j)
    def test_report_does_not_claim_final_without_event(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);j,plan=self.fixture(p);write_director_proof(p,j,plan)
            r=write_report(p);self.assertTrue(r['summary']['director_proof_valid']);self.assertFalse(r['summary']['official_final_renderer_completed']);self.assertIsNone(r['summary']['pipeline_bypass'])
if __name__=='__main__':unittest.main()
