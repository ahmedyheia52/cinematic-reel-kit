"""V8 CPU render scheduler, content-addressed checkpoints and output guard."""
import contextlib, hashlib, json, math, os, shutil, subprocess, tempfile, time, re
from fractions import Fraction
from pathlib import Path

PROFILES={"final":(1080,1920,18),"review":(720,1280,22),"draft":(540,960,23),"instant":(270,480,26)}
VERSION="v9.1-pipeline-enforcement-manual-alignment-1"
def digest(value):
    return hashlib.sha256(json.dumps(value,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
def file_hash(path):
    h=hashlib.sha256()
    with open(path,'rb') as f:
        for block in iter(lambda:f.read(1024*1024),b''):h.update(block)
    return h.hexdigest()
def tree_hash(root,files):
    root=Path(root)
    return digest([(str(p.relative_to(root)),file_hash(p)) for p in sorted(set(files)) if p.is_file()])
def input_paths(p,j,kit):
    """Actual served inputs; exclude outputs, QC, and checkpoint files."""
    p,kit=Path(p),Path(kit)
    assets=[p/n for n in ('head.json','logo_light.png','logo_dark.png','logo_color.png','custom.js')]
    for name in ('q','p','broll'):
        assets.extend(x for x in (p/name).rglob('*') if x.is_file())
    if j.get('brandFont'):assets.append(p/j['brandFont'])
    engine=[x for name in ('engine','vendor') for x in (kit/name).rglob('*') if x.is_file()]
    engine.extend(kit/'scripts'/n for n in ('render.py','render_cache.py','common.py','runtime_budget.py','typography_cache.py','typography.py','pipeline_guard.py'))
    return assets,engine
def input_stamp(p,j,kit):
    a,e=input_paths(p,j,kit)
    files=[*a,*e,Path(p)/'project.json']
    def stamp(f):
        # Small inputs are identified by their bytes: a coarse or virtual
        # filesystem can report the same timestamps for a rewritten file.
        try:
            s=f.stat()
            if s.st_size<=2_000_000:
                h=hashlib.sha256()
                with open(f,'rb') as fh:
                    for block in iter(lambda:fh.read(1<<20),b''):h.update(block)
                return [s.st_size,h.hexdigest()]
            return [s.st_size,s.st_mtime_ns,s.st_ctime_ns,s.st_ino]
        except FileNotFoundError:return None
    return digest([(str(f),stamp(f)) for f in sorted(set(files))])
def inputs(p,j,kit):
    a,e=input_paths(p,j,kit)
    return digest({'version':VERSION,'assets':tree_hash(p,a),'engine':tree_hash(kit,e),
                   'global':{k:v for k,v in j.items() if k!='scenes'}})
def snapshot(p,j,kit,base=None):
    return digest([base or inputs(p,j,kit),j.get('scenes'),file_hash(Path(p)/'mix.wav')])
def chunk_seconds(seconds=None):
    """Checkpoint length in output seconds: explicit argument, else REELKIT_CHUNK_SECONDS, else 6."""
    if seconds is not None:return float(seconds)
    raw=os.environ.get('REELKIT_CHUNK_SECONDS')
    if raw is None or str(raw).strip()=='' :return 6.0
    try:value=float(raw)
    except ValueError:raise ValueError('REELKIT_CHUNK_SECONDS must be a number of seconds')
    if not math.isfinite(value) or value<=0:raise ValueError('REELKIT_CHUNK_SECONDS must be a positive number of seconds')
    return value

def chunks(I,scenes,N,F,base,profile,encoder,seconds=None):
    """Use exact scene boundaries. Include all intersecting transition neighbors.

    Timing changes invalidate the whole timeline; equal-timing scene edits only
    affect their own chunks and adjacent transition dependencies. Checkpoint
    length comes from chunk_seconds(), so a host with a short command window can
    render the same output in smaller resumable pieces.
    """
    seconds=chunk_seconds(seconds)
    fs=float(F); starts=[max(0,min(N,math.ceil(float(s['exactStart'])*fs-1e-8))) for s in I]
    ends=starts[1:]+[N]
    timeline=[(s['exactStart'],s['exactEnd']) for s in I]
    common=digest([base,profile,encoder,str(F),N,timeline])
    result=[]
    for i,(a,b) in enumerate(zip(starts,ends)):
        for x in range(a,b,max(1,round(seconds*fs))):
            y=min(b,x+max(1,round(seconds*fs)))
            # All possible overlapping transition windows, even short scenes.
            deps={i}
            for k in range(1,len(I)):
                s=I[k];t=s['exactStart']
                # Legacy transition and invalid/short scene cases use a conservative pad.
                lo=t-max(.16,float(s.get('transitionBefore') or 0))-1/fs
                hi=t+max(.26,float(s.get('transitionAfter') or 0))+1/fs
                if x/fs<=hi and (y-1)/fs>=lo:deps.update((k-1,k))
            dep=[(k,scenes[k] if k<len(scenes) else None,I[k]) for k in sorted(deps)]
            result.append({'a':x,'b':y,'key':digest([common,x,y,dep]),'scene':i+1})
    if not result or result[0]['a']!=0 or result[-1]['b']!=N or any(a['b']!=b['a'] for a,b in zip(result,result[1:])):
        raise ValueError('Chunk timeline does not cover the exact source frame count')
    return result
def concat_manifest(paths,chunks,fps):
    # Exact per-chunk duration rather than the MP4 container's rounded duration.
    # ffconcat resolves the paths relative to its own file.
    return ''.join(f'file {name}\nduration {float(Fraction(c["b"]-c["a"],1)/Fraction(fps)):.9f}\n' for name,c in zip(paths,chunks))
def _read(path):
    try:return Path(path).read_text().strip()
    except OSError:return ''
def resources():
    cpus=len(os.sched_getaffinity(0)) if hasattr(os,'sched_getaffinity') else (os.cpu_count() or 1)
    try:
        a,b=_read('/sys/fs/cgroup/cpu.max').split()
        if a!='max':cpus=min(cpus,max(1,math.floor(int(a)/int(b))))
    except (ValueError,OSError):pass
    try:
        quota=int(_read('/sys/fs/cgroup/cpu/cpu.cfs_quota_us'));period=int(_read('/sys/fs/cgroup/cpu/cpu.cfs_period_us'))
        if quota>0:cpus=min(cpus,max(1,quota//period))
    except (ValueError,OSError):pass
    mem=2*1024**3
    for line in _read('/proc/meminfo').splitlines():
        if line.startswith('MemAvailable:'):mem=int(line.split()[1])*1024;break
    for lim,cur in [('/sys/fs/cgroup/memory.max','/sys/fs/cgroup/memory.current'),('/sys/fs/cgroup/memory/memory.limit_in_bytes','/sys/fs/cgroup/memory/memory.usage_in_bytes')]:
        try:mem=min(mem,max(0,int(_read(lim))-int(_read(cur))))
        except ValueError:pass
    return {'cpu':cpus,'memory_bytes':mem}
def worker_count(request='auto',res=None):
    r=res or resources()
    # Keep capacity for browser/SwiftShader + FFmpeg, avoid swapping.
    limit=max(1,min(4,r['cpu']//2,max(1,(r['memory_bytes']-512*1024**2)//(1500*1024**2))))
    if str(request)=='auto':return min(2,limit)
    n=int(request)
    if n<1:raise ValueError('--workers must be auto or a positive integer')
    return min(n,limit)
def atomic_json(path,data):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(mode='w',dir=path.parent,delete=False,encoding='utf-8') as f:
        tmp=f.name;json.dump(data,f,ensure_ascii=False,indent=2)
    try:os.replace(tmp,path)
    finally:
        if os.path.exists(tmp):os.unlink(tmp)
@contextlib.contextmanager
def project_lock(directory):
    import fcntl
    directory=Path(directory);directory.mkdir(parents=True,exist_ok=True)
    with open(directory/'render.lock','a') as f:
        try:fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError:raise RuntimeError('Another render is already writing this project')
        yield
def verify(path,n,profile,fps,audio=False):
    raw=subprocess.check_output(['ffprobe','-v','error','-count_packets','-show_streams','-show_format','-of','json',str(path)])
    d=json.loads(raw);v=next(s for s in d['streams'] if s['codec_type']=='video')
    w,h,_=PROFILES[profile]
    if (v['width'],v['height'])!=(w,h) or v['codec_name']!='h264' or v['pix_fmt']!='yuv420p' or int(v.get('nb_read_packets',0))!=n:
        raise ValueError('Invalid resolution/codec/pixel format/frame count')
    if v.get('color_space')!='bt709' or v.get('color_range')!='tv' or v.get('color_primaries')!='bt709' or v.get('color_transfer')!='bt709':
        raise ValueError('Invalid final color metadata')
    if Fraction(v['r_frame_rate'])!=Fraction(fps):raise ValueError('Unexpected frame rate')
    # Check duration within one frame, including fractional frame rates.
    if abs(float(v['duration'])-n/float(Fraction(fps)))>1/float(Fraction(fps))+.001:raise ValueError('Invalid video duration')
    aud=[s for s in d['streams'] if s['codec_type']=='audio']
    if bool(aud)!=audio:raise ValueError('Unexpected audio stream')
    if audio and abs(float(aud[0]['duration'])-n/float(Fraction(fps)))>max(.075,1/float(Fraction(fps))):raise ValueError('Audio/video duration mismatch')
    if audio:
        # Video packets can arrive in B-frame decode order. Sorted PTS must
        # describe exactly one sample per authored frame, with at most one
        # container tick of fractional-time rounding.
        packets=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v','-show_packets','-show_entries','packet=pts','-of','json',str(path)]))['packets']
        ticks=sorted(int(x['pts']) for x in packets)
        step=1/(Fraction(fps)*Fraction(v['time_base']))
        if len(ticks)!=n or len(set(ticks))!=n or any(abs(t-k*step)>1 for k,t in enumerate(ticks)):
            raise ValueError('Video PTS are not on the original frame timeline')
    return d
def get_valid(directory,c,profile,fps):
    v=Path(directory)/(c['key']+'.mp4');m=v.with_suffix('.json')
    try:
        meta=json.loads(m.read_text())
        if meta['key']!=c['key'] or meta['sha256']!=file_hash(v):return None
        verify(v,c['b']-c['a'],profile,fps);return v
    except (OSError,ValueError,KeyError,StopIteration,subprocess.CalledProcessError):return None
def commit(directory,c,temp,profile,fps):
    verify(temp,c['b']-c['a'],profile,fps)
    v=Path(directory)/(c['key']+'.mp4');h=file_hash(temp)
    os.replace(temp,v);atomic_json(v.with_suffix('.json'),{'key':c['key'],'sha256':h,'frames':c['b']-c['a']})
    return v


def prune_cache(directory,protected,budget):
    """After a successful publish only. Never remove current or unrelated files."""
    directory=Path(directory);items=[];removed=0
    for v in directory.glob('*.mp4'):
        if not re.fullmatch(r'[a-f0-9]{64}',v.stem):continue
        m=v.with_suffix('.json')
        try:items.append((v.stat().st_mtime,v.stat().st_size+(m.stat().st_size if m.exists() else 0),v,m))
        except OSError:continue
    total=sum(x[1] for x in items)
    for _,size,v,m in sorted(items):
        if total<=budget:break
        if v.stem in protected:continue
        try:
            v.unlink();m.unlink(missing_ok=True);total-=size;removed+=1
        except OSError:pass
    # Only abandoned temp encodes belonging to this renderer; active lock held.
    for v in directory.glob('*.tmp.mp4'):
        if re.fullmatch(r'[a-f0-9]{64}\.\d+\.tmp\.mp4',v.name):
            try:
                if time.time()-v.stat().st_mtime>3600:v.unlink()
            except OSError:pass
    return {'retained_bytes':total,'removed_stale_chunks':removed,'soft_budget_bytes':budget}
