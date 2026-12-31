"""Isolated ASR execution and exact-input local candidate reuse."""
import importlib.metadata, json, subprocess, sys, tempfile, time
from pathlib import Path
from render_cache import digest,file_hash,atomic_json
from runtime_budget import policy,Monitor

def model_stamp(model):
    p=Path(model).resolve()
    # Stat metadata for all model files: no reread of hundreds of MB per pass.
    files=[]
    for f in sorted(p.rglob('*')):
        if f.is_file():
            s=f.stat()
            files.append([str(f.relative_to(p)),s.st_size,s.st_mtime_ns,s.st_ctime_ns,s.st_ino])
    return [str(p),files]

def cache_key(query,audio_hash):
    q={k:v for k,v in query.items() if k!='path'}
    packages={}
    for name in ('faster-whisper','ctranslate2','vosk','numpy'):
        try:packages[name]=importlib.metadata.version(name)
        except importlib.metadata.PackageNotFoundError:packages[name]=None
    modules=[file_hash(Path(__file__).with_name(f)) for f in ('asr_worker.py','asr_engines.py','asr_consensus.py','asr_runtime.py')]
    return digest([audio_hash,q,model_stamp(q['model']),packages,modules])

def run_isolated(query,out,audio_hash,*,fresh=False):
    """Save each successful candidate before the next process is launched."""
    key=cache_key(query,audio_hash)
    cache=Path(out)/'candidate-cache'/query['engine'];cache.mkdir(parents=True,exist_ok=True)
    dest=cache/(key+'.json')
    if not fresh and dest.exists():
        try:
            old=json.loads(dest.read_text())
            if old['key']==key and old['result']['status']=='ok' and old['result']['words'] and old['checksum']==digest(old['result']):
                return {**old['result'],'cache_hit':True,'elapsed_this_run_seconds':0}
        except (OSError,ValueError,KeyError):pass
    start=time.monotonic()
    with tempfile.TemporaryDirectory(prefix='asr-',dir=out) as tmp:
        q=Path(tmp)/'request.json';r=Path(tmp)/'result.json';atomic_json(q,query)
        with Monitor() as monitor:
            proc=subprocess.run([sys.executable,str(Path(__file__).with_name('asr_worker.py')),str(q),str(r)])
        try:
            if proc.returncode:raise RuntimeError(f'engine child exited {proc.returncode}')
            result=json.loads(r.read_text())
        except (OSError,ValueError,RuntimeError) as e:
            engine=query['engine']
            result={'id':engine,'family':'vosk' if engine=='vosk' else 'whisper','model':Path(query['model']).name,
                    'variant':'independent' if engine=='vosk' else 'review_no_vad' if engine=='whisper-review' else 'primary',
                    'status':'failed','words':[],'error':str(e),'seconds':round(time.monotonic()-start,2)}
        result['runtime_metrics']=monitor.report()
    if result['status']=='ok':
        atomic_json(dest,{'key':key,'checksum':digest(result),'result':result})
        # Keep one successful exact-input result for this engine/audio directory.
        for f in cache.glob('*.json'):
            if f!=dest:
                try:f.unlink()
                except OSError:pass
    return {**result,'cache_hit':False,'elapsed_this_run_seconds':round(time.monotonic()-start,3)}
