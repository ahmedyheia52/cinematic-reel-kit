"""Optional unattended CLI for the OFFLINE HEURISTIC director.
The Claude Skill is the preferred semantic workflow: it interprets the
transcript and authors a plan. This CLI needs the local speech model unless
--words or --srt is provided. It never trims speech or uses added music.
python scripts/make_reel.py VIDEO PROJECT_DIR [--plan FILE] [--words FILE]
"""
import argparse,os,sys,subprocess,shutil
from pathlib import Path
from common import KIT,WHISPER,load,RUNTIME
from runtime_budget import Monitor
from render_cache import atomic_json
STAGES=[]
REPORT=None
def run(*args):
    print('>',*args,flush=True)
    status='failed'
    try:
        with Monitor() as monitor:
            subprocess.run([sys.executable,str(Path(KIT)/'scripts'/args[0]),*map(str,args[1:])],check=True)
        status='ok'
    finally:
        STAGES.append({'stage':args[0],'operation':str(args[2]) if args[0]=='render.py' and len(args)>2 else '', 'status':status,**monitor.report()})
        if REPORT:atomic_json(REPORT,{'runtime':RUNTIME,'stages':STAGES,'total_measured_seconds':round(sum(s['seconds'] for s in STAGES),3)})
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('video');a.add_argument('project');a.add_argument('--plan');a.add_argument('--words');a.add_argument('--srt');a.add_argument('--lang',default='ar');a.add_argument('--require-two-asr',action='store_true');a.add_argument('--asr-candidate',action='append',default=[]);a.add_argument('--broll-manifest');a.add_argument('--footage',choices=['auto','card','full','cutout'],default='auto');a.add_argument('--workers',default='auto');a.add_argument('--preview',action='store_true');a.add_argument('--isolate',action='store_true');a=a.parse_args()
    p=Path(a.project).resolve();v=Path(a.video).resolve()
    if p.exists() and any(p.iterdir()):sys.exit('Use a new empty project folder; existing projects are never overwritten.')
    if not v.is_file():sys.exit('Source video missing')
    global REPORT
    REPORT=p/'pipeline-performance.json'
    os.environ["REELKIT_RUNTIME"]="instinct" if RUNTIME["low_memory"] else "standard"
    run('inspect_clip.py',v,p)
    run('project.py',p,'init')
    if a.words:shutil.copyfile(a.words,p/'words.json')
    elif a.srt:run('transcribe.py',p,'--srt',a.srt)
    else:run('transcribe.py',p,'--lang',a.lang,*(['--require-two'] if a.require_two_asr else []),*[v for f in a.asr_candidate for v in ('--import-candidate',f)])
    # Conservatively use card; a host with vision can choose a better crop and
    # direct full/cutout shots, inspect burned captions, and correct transcript.
    try:run('prep_footage.py',p,*(['--cutout'] if a.footage=='cutout' else []))
    except subprocess.CalledProcessError:
        if a.footage!='cutout':raise
        print('WARNING: cutout preparation failed, retrying card/full preparation.')
        a.footage='auto';run('prep_footage.py',p)
    if a.broll_manifest:run('broll.py',p,'--manifest',a.broll_manifest)
    run('director.py',p,'compile','--footage',a.footage,*(['--plan',a.plan] if a.plan else []))
    run('director.py',p,'audit')
    run('voice.py',p,*(['--isolate'] if a.isolate else []))
    try:run('transcribe.py',p,'--file','check.wav','--lang',a.lang)
    except subprocess.CalledProcessError:print('WARNING: independent check-mix transcription unavailable; review audio before publication.')
    run('render.py',p,'check','--motion','--repair-layout','--with-transitions')
    if a.preview:run('render.py',p,'preview',p/'preview.mp4','--workers',a.workers)
    run('render.py',p,'final',p/'reel.mp4','--workers',a.workers)
    run('render.py',p,'cover',p/'cover.jpg')
    print('DONE',p/'reel.mp4','\nReview the transcript and contact sheets. Standalone CLI uses cautious rules, not a semantic or visual-review AI.')
if __name__=='__main__':main()
