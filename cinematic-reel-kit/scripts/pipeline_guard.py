"""V9.1 official-pipeline provenance and fail-closed renderer guard.

This is a structural integrity guard, not a cryptographic security boundary against
someone deliberately editing repository code. It prevents accidental direct-render
shortcuts, stale inputs, hand-authored scenes and missing typography from being
mistaken for the official director pipeline.
"""
from __future__ import annotations
import copy, hashlib, json, os
from datetime import datetime, timezone
from pathlib import Path
from render_cache import atomic_json, digest

REVISION='v10.2-editorial-portrait-1'
class PipelineError(RuntimeError):pass

def require_policy(p):
    from policy_gate import validate,PolicyError
    try:return validate(p)
    except PolicyError as e:raise PipelineError(str(e)) from e


def read(path):return json.loads(Path(path).read_text(encoding='utf-8'))
def sha(path):
    h=hashlib.sha256()
    with open(path,'rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return h.hexdigest()
def kit_root():return Path(__file__).resolve().parents[1]
def record(p,stage,**evidence):
    p=Path(p);p.mkdir(parents=True,exist_ok=True)
    event={'stage':stage,'status':'completed','at':datetime.now(timezone.utc).isoformat(),'revision':REVISION,**evidence}
    proof=p/'director-proof.json'
    if proof.is_file():event.setdefault('director_proof_sha256',sha(proof))
    with open(p/'pipeline-events.jsonl','a',encoding='utf-8') as f:f.write(json.dumps(event,ensure_ascii=False,sort_keys=True)+'\n')
    return event

def invalidate(p):
    p=Path(p)
    for name in ('director-proof.json','typography-layout.json'):(p/name).unlink(missing_ok=True)

def _manual_status(p):
    status=Path(p)/'transcription_status.json'
    if not status.exists():raise PipelineError('Transcript provenance missing. Use transcribe.py, manual_transcript.py, or register timestamped words before Director compilation.')
    s=read(status)
    words=read(Path(p)/'words.json')
    if s.get('transcript_sha256')!=digest(words):raise PipelineError('Transcript words do not match their provenance status; reimport/retranscribe.')
    if s.get('transcript_source')=='manual' or s.get('mode')=='manual_text_acoustic_alignment':
        if s.get('alignment_status')!='success' or s.get('unresolved_indices'):raise PipelineError('Manual transcript alignment unresolved; final pipeline blocked.')
        text=Path(p)/'transcript-manual.txt'
        if not text.exists() or hashlib.sha256(text.read_text(encoding='utf-8').encode('utf-8')).hexdigest()!=s.get('manual_text_sha256'):
            raise PipelineError('Manual text changed or is missing; rerun alignment.')
        # Audio hash is the normalized 16k WAV hash used by the aligner. Verify
        # against the exact current project a.wav when already in that format.
        from asr_engines import audio_info
        try:_,ah=audio_info(Path(p)/'a.wav')
        except Exception:
            try:_,ah=audio_info(Path(p)/'asr/manual/normalized.wav')
            except Exception:ah=None
        if ah is None or ah!=s.get('source_sha256'):raise PipelineError('Source audio cannot be verified or changed after manual alignment.')
        report=Path(p)/s.get('report','asr/manual/alignment-report.json')
        if not report.exists():raise PipelineError('Manual alignment report missing.')
        mr=read(report)
        if mr.get('alignment_status')!='success' or mr.get('source_sha256')!=s.get('source_sha256') or mr.get('manual_text_sha256')!=s.get('manual_text_sha256') or mr.get('transcript_sha256')!=s.get('transcript_sha256'):
            raise PipelineError('Manual alignment report does not match current source/text/words.')
        if s.get('review_attested'):
            rp=Path(p)/'asr/manual/review-plan-used.json'
            if not rp.is_file() or sha(rp)!=s.get('review_plan_sha256'):raise PipelineError('Manual audio-review attestation is missing or changed.')
        return s
    return s


def register_imported_words(p,source):
    """Explicit migration/import for already timestamped words; no invented timing."""
    p=Path(p);source=Path(source);rows=read(source);j=read(p/'project.json')
    end=float(j['auto']['speech'])/float(j['auto']['fps']);last=-1.
    if not isinstance(rows,list) or not rows:raise PipelineError('Imported words must be a nonempty list.')
    for i,r in enumerate(rows):
        if not isinstance(r,list) or len(r)!=2 or not isinstance(r[0],str) or not r[0].strip() or not isinstance(r[1],(int,float)) or isinstance(r[1],bool) or not 0<=r[1]<end or r[1]<last:
            raise PipelineError(f'Invalid/nonmonotonic imported word at index {i}.')
        last=r[1]
    atomic_json(p/'words.json',rows);atomic_json(p/'word_review.json',[])
    status={'version':1,'mode':'imported_timestamped_words','transcript_source':'timestamped',
            'transcript_sha256':digest(rows),'verified':False,'unresolved_indices':[],
            'note':'Explicitly imported timing; not acoustically verified by this operation.'}
    atomic_json(p/'transcription_status.json',status);return status

def _baseline(j):return copy.deepcopy(j)
def _compare_project(base,current):
    """Only official layout mutations may occur after Director compilation."""
    b=copy.deepcopy(base);c=copy.deepcopy(current)
    bs=b.get('scenes');cs=c.get('scenes')
    if not isinstance(bs,list) or not isinstance(cs,list) or len(bs)!=len(cs):raise PipelineError('Scene count differs from official Director output; recompile.')
    for i,(old,new) in enumerate(zip(bs,cs)):
        if not isinstance(old,dict) or not isinstance(new,dict):raise PipelineError('Invalid scene object')
        # Typography engine may add/replace a measured caption zone.
        new.pop('captionZone',None);old.pop('captionZone',None)
        # Official negative-space fallback may downgrade full footage to card.
        if new.get('footage')!=old.get('footage'):
            if old.get('footage')=='full' and new.get('footage')=='card' and new.get('speakerShot')=='locked':
                new['footage']=old['footage']
                if 'speakerShot' in old:new['speakerShot']=old['speakerShot']
                else:new.pop('speakerShot',None)
            else:raise PipelineError(f'Scene {i+1}: footage changed outside official typography fallback.')
        # QC may only shrink existing line size; all wording/timing stays exact.
        ol=old.get('lines',[]);nl=new.get('lines',[])
        if len(ol)!=len(nl):raise PipelineError(f'Scene {i+1}: caption lines changed.')
        for a,z in zip(ol,nl):
            if z.get('s')!=a.get('s'):
                v=z.get('s');prior=a.get('s')
                if not isinstance(v,(int,float)) or not isinstance(prior,(int,float)) or not 72<=v<=prior:
                    raise PipelineError(f'Scene {i+1}: caption size changed outside QC shrink.')
                z['s']=prior
    if digest(b)!=digest(c):raise PipelineError('Project differs from official Director output; edit the indexed plan and recompile, not project.json.')

def write_director_proof(p,j,plan_path):
    p=Path(p);root=kit_root();policy=require_policy(p);audit=read(p/'director-audit.json')
    if audit.get('issues'):raise PipelineError('Director audit failed; no proof written.')
    if 'visualDirection' in j and j.get('visualDirection',{}).get('version')!=10:raise PipelineError('V10 visual direction metadata missing/invalid; recompile.')
    if j.get('typography')!={'version':9,'mode':'adaptive'}:raise PipelineError('Director did not activate V9 adaptive typography.')
    status=_manual_status(p)
    proof={'version':1,'revision':REVISION,'compiler_sha256':sha(root/'scripts/director.py'),
           'guard_sha256':sha(Path(__file__)),'policy_ack_sha256':sha(p/'policy-read.json'),'policy_ack_id':policy['ack_id'],'policy_source_sha256':sha(p/'policy-source.json') if (p/'policy-source.json').exists() else None,'words_sha256':sha(p/'words.json'),
           'plan_sha256':sha(plan_path),'audit_sha256':sha(p/'director-audit.json'),
           'project_sha256':digest(j),'project_baseline':_baseline(j),
           'transcription_status_sha256':sha(p/'transcription_status.json') if (p/'transcription_status.json').exists() else None,
           'transcript_source':(status or {}).get('transcript_source','automatic_or_imported'),
           'director_audit_issues':audit.get('issues',[])}
    atomic_json(p/'director-proof.json',proof)
    record(p,'director_compile',proof_sha256=sha(p/'director-proof.json'),words_sha256=proof['words_sha256'],
           plan_sha256=proof['plan_sha256'],scene_count=len(j.get('scenes',[])),typography=j['typography'],
           transcript_source=proof['transcript_source'],visual_styles=audit.get('visual_styles',{}))
    return proof

def validate_director(p,j):
    p=Path(p);root=kit_root();policy=require_policy(p);f=p/'director-proof.json'
    if not f.is_file():raise PipelineError('Official Director proof missing. Run director.py PROJECT compile; direct handwritten rendering is blocked.')
    proof=read(f)
    if proof.get('policy_ack_sha256')!=sha(p/'policy-read.json') or proof.get('policy_ack_id')!=policy['ack_id']:
        raise PipelineError('Policy acknowledgement changed after Director compilation; recompile.')
    if proof.get('policy_source_sha256')!=(sha(p/'policy-source.json') if (p/'policy-source.json').exists() else None):
        raise PipelineError('Source policy binding changed after Director compilation; recompile.')
    if proof.get('revision')!=REVISION or proof.get('compiler_sha256')!=sha(root/'scripts/director.py') or proof.get('guard_sha256')!=sha(Path(__file__)):
        raise PipelineError('Director/guard version changed; recompile with the current official pipeline.')
    for name,k in (('words.json','words_sha256'),('director-plan-used.json','plan_sha256'),('director-audit.json','audit_sha256')):
        path=p/name
        if not path.is_file() or sha(path)!=proof.get(k):raise PipelineError(f'{name} missing or changed after Director compilation; recompile.')
    if digest(proof.get('project_baseline',{}))!=proof.get('project_sha256'):raise PipelineError('Director proof baseline is corrupt.')
    audit=read(p/'director-audit.json')
    if j.get('visualDirection',{}).get('version',0)>=10 and (audit.get('visual_direction_version')!=10 or audit.get('style_audit')!='passed'):raise PipelineError('V10 visual-style Director audit missing or failed; recompile.')
    if audit.get('issues') or not audit.get('full_source'):raise PipelineError('Director audit does not prove full speech coverage.')
    status_path=p/'transcription_status.json'
    expected=proof.get('transcription_status_sha256')
    if (sha(status_path) if status_path.exists() else None)!=expected:raise PipelineError('Transcript provenance changed after Director compilation; recompile.')
    _manual_status(p)
    if j.get('typography')!={'version':9,'mode':'adaptive'}:raise PipelineError('Mandatory V9 adaptive typography configuration missing or altered.')
    validate_caption_pulses(j)
    _compare_project(proof.get('project_baseline',{}),j)
    return proof

def validate_caption_pulses(j):
    """A scene is built from spoken pulses, not a wall of text.

    Every scene carries compiled caption lines; every line belongs to a pulse
    (a group) and carries the time it leaves the screen. A scene with no lines,
    or with lines that never clear, is a handwritten wall of text wearing the
    Director's name, and the pipeline refuses it.
    """
    scenes=j.get('scenes') or []
    if not scenes:raise PipelineError('Project has no scenes.')
    for i,s in enumerate(scenes,1):
        lines=s.get('lines') or []
        if not lines:raise PipelineError(f'Scene {i}: no caption lines; every scene is compiled from spoken pulses.')
        groups=set()
        for line in lines:
            if line.get('group') is None:raise PipelineError(f'Scene {i}: caption line without a pulse group.')
            groups.add(line.get('group'))
        if not groups:raise PipelineError(f'Scene {i}: no pulses.')
        if not any(line.get('out') is not None for line in lines):
            raise PipelineError(f'Scene {i}: no caption line ever clears the screen; a pulse must hand over to the next.')
    return True

def validate_typography(p,j):
    from typography_cache import cached_plan
    report=cached_plan(Path(p),j,str(kit_root()))
    if not report:raise PipelineError('Typography layout proof missing/stale. Run render.py PROJECT typography (or let the official renderer analyze it).')
    if report.get('version')!=9 or len(report.get('scenes',[]))!=len(j.get('scenes',[])):
        raise PipelineError('Typography layout proof is incomplete.')
    return report

def write_report(p,stages=None):
    p=Path(p);events=[]
    policy_ok=False;policy_error=None
    try:require_policy(p);policy_ok=True
    except PipelineError as e:policy_error=str(e)
    try:
        for line in (p/'pipeline-events.jsonl').read_text(encoding='utf-8').splitlines():
            if line.strip():events.append(json.loads(line))
    except FileNotFoundError:pass
    artifacts={}
    for name in ('policy-read.json','policy-source.json','words.json','transcription_status.json','director-plan-used.json','director-decisions.json','director-proof.json','director-audit.json','typography-layout.json','qc-layout.json','render-report.json','reel.mp4','cover.jpg'):
        f=p/name
        if f.is_file():artifacts[name]={'sha256':sha(f),'bytes':f.stat().st_size}
    status=read(p/'transcription_status.json') if (p/'transcription_status.json').is_file() else {}
    manual_report=read(p/'asr/manual/alignment-report.json') if (p/'asr/manual/alignment-report.json').is_file() else {}
    manual_fallback=manual_report if not status or status.get('transcript_source')=='manual' else {}
    director_ok=False;typography_ok=False;guard_error=None
    try:
        if (p/'project.json').is_file():
            current_project=read(p/'project.json');validate_director(p,current_project);director_ok=True
            try:validate_typography(p,current_project);typography_ok=True
            except (PipelineError,OSError,ValueError,KeyError):pass
    except (PipelineError,OSError,ValueError,KeyError) as e:guard_error=str(e)
    current_proof=sha(p/'director-proof.json') if (p/'director-proof.json').is_file() else None
    def current_event(e):return bool(current_proof and e.get('director_proof_sha256',e.get('proof_sha256'))==current_proof)
    typography_events=[e for e in events if e.get('stage')=='typography_engine' and current_event(e)]
    final_events=[e for e in events if e.get('stage')=='official_renderer' and e.get('operation')=='final' and current_event(e)]
    final_verified=False
    for e in final_events:
        f=Path(e.get('output',''))
        if f.is_file() and e.get('output_sha256')==sha(f):final_verified=True
    brand_logo=(p/'logo_dark.png').is_file()
    emphasised=accented=0
    try:
        for sc in read(p/'project.json').get('scenes',[]):
            ls=sc.get('lines') or []
            if any(l.get('emphasis') is not None for l in ls):emphasised+=1
            if any(l.get('role')=='accent' for l in ls):accented+=1
    except Exception:pass
    summary={'policy_ack_valid':policy_ok,'brand_logo_present':brand_logo,'scenes_with_emphasis':emphasised,'scenes_with_accent_role':accented,'policy_ack_error':policy_error,'transcript_source':status.get('transcript_source',manual_fallback.get('transcript_source','automatic_or_imported' if status else None)),
             'alignment_status':status.get('alignment_status',manual_fallback.get('alignment_status')),
             'automatic_consensus_skipped':status.get('automatic_consensus_skipped',manual_fallback.get('automatic_consensus_skipped')),
             'acoustic_reference_used':status.get('acoustic_reference_used',manual_fallback.get('acoustic_reference_used')),
             'director_executed':any(e.get('stage')=='director_compile' and current_event(e) for e in events),
             'director_proof_valid':director_ok,'typography_proof_valid':typography_ok,'typography_engine_analyzed':any(e.get('execution')=='analyzed' for e in typography_events),
             'typography_cache_used':any(e.get('execution')=='cache_hit' for e in typography_events),
             'official_final_renderer_completed':bool(final_events),'final_output_hash_verified':final_verified,
             'pipeline_bypass':False if director_ok and typography_ok and final_verified else None,
             'unresolved_segments':status.get('unresolved_indices',manual_fallback.get('unresolved_indices',[])),'guard_error':guard_error}
    report={'version':'V10.2','revision':REVISION,'summary':summary,'events':events,'stages':stages or [],'artifacts':artifacts,
            'note':'Events are written after actual stage completion; absence is not success. This is runtime evidence, not a human visual/audio review.'}
    atomic_json(p/'pipeline-report.json',report)
    if not brand_logo:
        print('!'*76);print('!! PIPELINE WARNING: no brand logo in this project (logo_dark.png is missing).');print('!! The reel carries no mark. Run scripts/brand.py PROJECT --logo LOGO.png');print('!'*76)
    if emphasised>accented:
        print('!'*76);print(f'!! PIPELINE WARNING: {emphasised} scenes name an emphasised word but only {accented} compile an accent line.');print('!'*76)
    return report

if __name__=='__main__':
    import argparse
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('project');a.add_argument('command',choices=['import-words','report']);a.add_argument('--words');a=a.parse_args()
    if a.command=='import-words':
        if not a.words:a.error('--words FILE is required')
        print(json.dumps(register_imported_words(a.project,a.words),ensure_ascii=False,indent=2))
    else:print(json.dumps(write_report(a.project),ensure_ascii=False,indent=2))
