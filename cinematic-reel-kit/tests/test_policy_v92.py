import json,sys,tempfile,unittest,shutil,subprocess
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import policy_gate as gate
from pipeline_guard import PipelineError,require_policy,write_report

class PolicyGateTests(unittest.TestCase):
    def setUp(self):
        self.t=tempfile.TemporaryDirectory();self.base=Path(self.t.name)
        self.root=self.base/'kit';self.root.mkdir()
        for rel in gate.REQUIRED:
            f=self.root/rel;f.parent.mkdir(parents=True,exist_ok=True);f.write_text('policy '+rel,encoding='utf-8')
        self.p=self.base/'project'
    def tearDown(self):self.t.cleanup()
    def test_missing_ack_fails(self):
        with self.assertRaisesRegex(gate.PolicyError,'Missing/invalid'):gate.validate(self.p,self.root)
    def test_no_implicit_confirmation(self):
        with self.assertRaisesRegex(gate.PolicyError,'Explicit truthful'):
            gate.acknowledge(self.p,None,self.root)
        self.assertFalse(self.p.exists())
    def test_ack_is_current_and_idempotent(self):
        a=gate.acknowledge(self.p,gate.CONFIRMATION,self.root)
        self.assertEqual(a,gate.validate(self.p,self.root))
        self.assertEqual(a,gate.acknowledge(self.p,gate.CONFIRMATION,self.root))
        self.assertEqual(len(a['files']),len(gate.REQUIRED))
    def test_policy_change_fails_then_new_ack(self):
        a=gate.acknowledge(self.p,gate.CONFIRMATION,self.root)
        (self.root/gate.MASTER).write_text('changed',encoding='utf-8')
        with self.assertRaisesRegex(gate.PolicyError,'stale'):gate.validate(self.p,self.root)
        b=gate.acknowledge(self.p,gate.CONFIRMATION,self.root)
        self.assertNotEqual(a['ack_id'],b['ack_id'])
        self.assertEqual(b,gate.validate(self.p,self.root))
    def test_one_exact_source_per_ack(self):
        a=gate.acknowledge(self.p,gate.CONFIRMATION,self.root)
        src=self.p/'src.mp4';src.write_bytes(b'video-one')
        with self.assertRaisesRegex(gate.PolicyError,'not bound'):gate.validate(self.p,self.root)
        b=gate.bind_source(self.p,self.root)
        self.assertEqual(b['ack_id'],a['ack_id'])
        gate.validate(self.p,self.root)
        src.write_bytes(b'video-two')
        with self.assertRaisesRegex(gate.PolicyError,'Source video or policy'):gate.validate(self.p,self.root)
        c=gate.acknowledge(self.p,gate.CONFIRMATION,self.root)
        self.assertNotEqual(a['ack_id'],c['ack_id'])
        gate.validate(self.p,self.root)
    def test_multiple_sources_rejected(self):
        gate.acknowledge(self.p,gate.CONFIRMATION,self.root)
        (self.p/'src.mp4').write_bytes(b'one');(self.p/'src.mov').write_bytes(b'two')
        with self.assertRaisesRegex(gate.PolicyError,'Multiple source'):gate.bind_source(self.p,self.root)
    def test_missing_required_file_blocks(self):
        gate.acknowledge(self.p,gate.CONFIRMATION,self.root)
        (self.root/'SKILL.md').unlink()
        with self.assertRaisesRegex(gate.PolicyError,'missing'):gate.validate(self.p,self.root)
    def test_copied_ack_rejected(self):
        gate.acknowledge(self.p,gate.CONFIRMATION,self.root)
        other=self.base/'other';other.mkdir()
        shutil.copy(self.p/gate.ACK_NAME,other/gate.ACK_NAME)
        with self.assertRaisesRegex(gate.PolicyError,'another project'):gate.validate(other,self.root)
    def test_report_does_not_claim_missing_policy(self):
        report=write_report(self.p)
        self.assertFalse(report['summary']['policy_ack_valid'])
        self.assertIsNone(report['summary']['pipeline_bypass'])
    def test_real_cli_ack_check_and_director_blocks_without_ack(self):
        scripts=Path(gate.__file__).parent
        def run(script,*args):
            return subprocess.run([sys.executable,str(scripts/script),*map(str,args)],capture_output=True,text=True)
        missing=self.base/'no-ack'
        d=run('director.py',missing,'analyze')
        self.assertNotEqual(d.returncode,0)
        self.assertIn('policy-read.json',d.stdout+d.stderr)
        ack=run('policy_gate.py',self.p,'ack','--confirm-read',gate.CONFIRMATION)
        self.assertEqual(ack.returncode,0,ack.stdout+ack.stderr)
        check=run('policy_gate.py',self.p,'check')
        self.assertEqual(check.returncode,0,check.stdout+check.stderr)
        self.assertTrue((self.p/gate.ACK_NAME).is_file())
    def test_real_cli_refuses_confirmation_absence(self):
        scripts=Path(gate.__file__).parent
        x=subprocess.run([sys.executable,str(scripts/'policy_gate.py'),str(self.p),'ack'],capture_output=True,text=True)
        self.assertEqual(x.returncode,2)
        self.assertFalse(self.p.exists())
    def test_show_prints_full_master_and_hashes(self):
        import io,contextlib
        out=io.StringIO()
        with contextlib.redirect_stdout(out):gate.show(self.root)
        text=out.getvalue()
        self.assertIn('policy '+gate.MASTER,text)
        self.assertIn(gate.sha(self.root/gate.MASTER),text)
        self.assertIn(gate.CONFIRMATION,text)

if __name__=='__main__':unittest.main()
