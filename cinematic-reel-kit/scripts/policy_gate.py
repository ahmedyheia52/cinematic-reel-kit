"""V9.2 repository-first policy self-attestation gate (V10.2 policy set).

This records the host's explicit statement that it read the current policy.
It does NOT prove reading, understanding, or protect against deliberate tampering.
"""
from __future__ import annotations
import argparse, hashlib, json, os, sys, tempfile, uuid
from datetime import datetime, timezone
from pathlib import Path

POLICY_VERSION='V10.2'
POLICY_REVISION='v10.2-editorial-portrait-1'
CONFIRMATION='I_READ_THE_CURRENT_REEL_POLICY'
ACK_NAME='policy-read.json'
SOURCE_BIND_NAME='policy-source.json'
MASTER='INSTINCT-PROMPT-V9.1.md'
REQUIRED=(
    'AGENTS.md','SKILL.md','README.md',MASTER,
    'references/pipeline-v91.md','references/directing.md',
    'references/director-v6.md','references/typography-v9.md',
    'references/worlds-v7.md','references/instinct-v81.md',
    'references/render-v8.md','references/visual-direction-v10.md',
)
class PolicyError(RuntimeError): pass

def kit_root(): return Path(__file__).resolve().parents[1]

def sha(path):
    h=hashlib.sha256()
    with open(path,'rb') as f:
        for block in iter(lambda:f.read(1024*1024),b''): h.update(block)
    return h.hexdigest()

def snapshot(root=None):
    root=Path(root or kit_root()).resolve()
    out={}
    for rel in REQUIRED:
        f=root/rel
        if not f.is_file(): raise PolicyError(f'Required policy file missing: {rel}. Restore the complete repository before processing.')
        out[rel]=sha(f)
    return out

def atomic(path,data):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    fd,tmp=tempfile.mkstemp(prefix='.policy-',dir=str(path.parent))
    try:
        with os.fdopen(fd,'w',encoding='utf-8') as f:
            json.dump(data,f,ensure_ascii=False,indent=2,sort_keys=True)
            f.write('\n');f.flush();os.fsync(f.fileno())
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp):os.unlink(tmp)

def read_ack(project):
    try: return json.loads((Path(project)/ACK_NAME).read_text(encoding='utf-8'))
    except (OSError,ValueError,TypeError) as e: raise PolicyError(f'Missing/invalid {ACK_NAME}. Read repository policy and run policy_gate.py PROJECT ack. ({e})')

def source_state(project):
    p=Path(project)
    files=sorted(x for x in p.glob('src.*') if x.is_file())
    if len(files)>1:raise PolicyError('Multiple source videos in one project; use one fresh project per video.')
    if not files:return None
    f=files[0]
    return {'name':f.name,'sha256':sha(f),'bytes':f.stat().st_size}

def validate_source(project,ack):
    p=Path(project);current=source_state(p);marker=p/SOURCE_BIND_NAME
    if current is None:
        if marker.exists():raise PolicyError('Source binding exists but source video is missing; use a new project or restore the source.')
        return None
    if not marker.is_file():raise PolicyError('Source video is not bound to the current policy acknowledgement; rerun official source inspection after reading policy.')
    try:bound=json.loads(marker.read_text(encoding='utf-8'))
    except (OSError,ValueError,TypeError) as e:raise PolicyError(f'Invalid source binding: {e}')
    if not isinstance(bound,dict) or bound.get('ack_id')!=ack.get('ack_id') or bound.get('source')!=current:
        raise PolicyError('Source video or policy acknowledgement changed. Use a new project and fresh policy read for each video.')
    return bound

def bind_source(project,root=None):
    p=Path(project).resolve();a=validate(p,root,check_source=False);state=source_state(p)
    if state is None:raise PolicyError('No source video to bind.')
    bound={'version':1,'ack_id':a['ack_id'],'source':state,
           'note':'Source bytes are bound to this host self-attestation; this is not proof of reading.'}
    atomic(p/SOURCE_BIND_NAME,bound)
    return validate_source(p,a)

def validate(project,root=None,check_source=True):
    p=Path(project).resolve(); current=snapshot(root); a=read_ack(p)
    if not isinstance(a,dict): raise PolicyError('Policy acknowledgement must be an object.')
    if a.get('version')!=POLICY_VERSION or a.get('revision')!=POLICY_REVISION:
        raise PolicyError('Policy acknowledgement version changed; reread and acknowledge current policy.')
    if a.get('project_path')!=str(p):
        raise PolicyError('Policy acknowledgement belongs to another project path; create a fresh acknowledgement.')
    if a.get('implementation_sha256')!=sha(Path(__file__)):
        raise PolicyError('Policy gate implementation changed; reread and acknowledge current policy.')
    if a.get('attestation')!=CONFIRMATION or a.get('kind')!='host_self_attestation':
        raise PolicyError('Missing explicit host read attestation; read current policy first.')
    saved=a.get('files')
    if not isinstance(saved,dict):raise PolicyError('Policy file snapshot missing/invalid; reread and acknowledge current policy.')
    if saved!=current:
        changed=sorted(set(current)^set(saved) | {k for k in current if current[k]!=saved.get(k)})
        raise PolicyError('Repository policy changed or acknowledgement is stale: '+', '.join(changed)+'. Reread and acknowledge current files.')
    if not isinstance(a.get('ack_id'),str) or not a['ack_id'] or not isinstance(a.get('acknowledged_at'),str):
        raise PolicyError('Policy acknowledgement metadata incomplete.')
    if check_source:validate_source(p,a)
    return a

def acknowledge(project,confirmation,root=None):
    if confirmation!=CONFIRMATION:
        raise PolicyError('Explicit truthful confirmation required: '+CONFIRMATION)
    p=Path(project).resolve()
    # Do not replace a valid current attestation unnecessarily.
    try:return validate(p,root)
    except PolicyError:pass
    files=snapshot(root)
    a={'version':POLICY_VERSION,'revision':POLICY_REVISION,'kind':'host_self_attestation',
       'attestation':confirmation,'project_path':str(p),'ack_id':str(uuid.uuid4()),
       'implementation_sha256':sha(Path(__file__)),
       'acknowledged_at':datetime.now(timezone.utc).isoformat(),'files':files,
       'note':'Host self-attestation only; hashes prove file identity, not that a person/agent read or understood them.'}
    atomic(p/ACK_NAME,a)
    if source_state(p) is not None:bind_source(p,root)
    else:(p/SOURCE_BIND_NAME).unlink(missing_ok=True)
    return validate(p,root)

def show(root=None):
    root=Path(root or kit_root()).resolve();files=snapshot(root)
    print('Cinematic Reel Kit '+POLICY_VERSION+' — REQUIRED CURRENT POLICY')
    print('Read ALL required documents below; the canonical master follows in full.')
    for name,h in files.items():print(h+'  '+str(root/name))
    print(sha(Path(__file__))+'  '+str(Path(__file__).resolve())+' (policy gate implementation)')
    print('\n========== BEGIN CANONICAL MASTER (read in full) ==========\n')
    print((root/MASTER).read_text(encoding='utf-8'))
    print('\n========== END CANONICAL MASTER ==========\n')
    print('Read the listed SKILL, README, AGENTS and references before acknowledging.')
    print('Then: python3 scripts/policy_gate.py PROJECT ack --confirm-read '+CONFIRMATION)

def main():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument('project');a.add_argument('command',choices=['show','ack','check'])
    a.add_argument('--confirm-read',default=None)
    a=a.parse_args()
    try:
        if a.command=='show':show()
        elif a.command=='ack':
            out=acknowledge(a.project,a.confirm_read)
            print('Policy self-attestation recorded for',out['project_path'])
            print('ack_id:',out['ack_id'])
            print('This is not independent proof of reading/comprehension.')
        else:
            out=validate(a.project)
            print('Current policy acknowledgement valid:',out['ack_id'])
    except PolicyError as e:
        print('POLICY GATE BLOCKED:',e,file=sys.stderr);return 2
    return 0
if __name__=='__main__':raise SystemExit(main())
