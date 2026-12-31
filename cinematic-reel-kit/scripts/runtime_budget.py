"""Low-memory CPU policy; no visual or speech-quality settings live here."""
import os, time, threading, subprocess, sys
from pathlib import Path
from render_cache import resources

def policy(res=None, mode=None):
    r=res or resources()
    mode=mode or os.environ.get('REELKIT_RUNTIME','auto')
    if mode not in ('auto','instinct','standard'):
        raise ValueError('REELKIT_RUNTIME must be auto, instinct or standard')
    low=mode=='instinct' or (mode=='auto' and (r['cpu']<=2 or r['memory_bytes']<3*1024**3))
    return {'name':'instinct-2gb' if low else 'standard',
            'low_memory':low,'cpu_threads':max(1,min(2 if low else 4,r['cpu'])),
            'frame_batch':2 if low else 3,'browser_workers':1 if low else None,
            'cache_bytes':512*1024**2 if low else 2*1024**3,
            'resources':r}

def limit_native_threads():
    """Call before importing numpy/OpenCV/ONNX. Keep explicit GPU-free policy."""
    p=policy()
    if p['low_memory']:
        for key in ('OMP_NUM_THREADS','OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','NUMEXPR_NUM_THREADS','VECLIB_MAXIMUM_THREADS','BLIS_NUM_THREADS'):
            os.environ[key]=str(p['cpu_threads'])
    return p

def ffmpeg_threads():
    return ['-threads','1','-filter_threads','1','-filter_complex_threads','1'] if policy()['low_memory'] else []

def tree_rss(pid=None):
    """Sum RSS for this process tree; shared pages may be double counted."""
    pid=pid or os.getpid()
    nodes={}
    try: entries=list(Path('/proc').iterdir())
    except OSError:return None
    for path in entries:
        if not path.name.isdigit():continue
        try:
            s=(path/'status').read_text()
            fields=dict(line.split(':',1) for line in s.splitlines() if ':' in line)
            nodes[int(path.name)]=(int(fields['PPid']),int(fields.get('VmRSS','0').split()[0])*1024)
        except (OSError,ValueError,KeyError,IndexError):continue
    if pid not in nodes:return None
    children={}
    for k,(parent,rss) in nodes.items():children.setdefault(parent,[]).append(k)
    seen=set();stack=[pid];total=0
    while stack:
        k=stack.pop()
        if k in seen:continue
        seen.add(k);total+=nodes[k][1];stack.extend(children.get(k,[]))
    return total

class Monitor:
    """Sample process-tree RSS without a dependency, not a hard memory limit."""
    def __enter__(self):
        self.start=time.monotonic();self.peak=None;self.stop=threading.Event()
        def sample():
            while not self.stop.is_set():
                n=tree_rss()
                if n is not None:self.peak=max(n,self.peak or 0)
                self.stop.wait(.75)
        self.thread=threading.Thread(target=sample,daemon=True);self.thread.start()
        return self
    def __exit__(self,*args):
        self.stop.set();self.thread.join()
        self.seconds=time.monotonic()-self.start
    def report(self):
        return {'seconds':round(self.seconds,3),'sampled_peak_tree_rss_mib':None if self.peak is None else round(self.peak/1024**2,1),
                'rss_note':'Sampled process tree RSS; includes shared pages and can miss transient peaks.'}

if __name__=='__main__':
    import json
    print(json.dumps(policy(),indent=2))
