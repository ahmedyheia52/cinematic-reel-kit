"""V8 CPU-first final renderer. Full-quality final, true-resolution previews and resumable chunks.
python3 render.py PROJECT final OUT.mp4 [--workers auto|1|2] [--allow-warnings]
python3 render.py PROJECT preview OUT.mp4 [--profile instant|draft|review]
python3 render.py PROJECT benchmark [--profile final|review|draft|instant]
python3 render.py PROJECT check [--motion] [--profile review]
"""
import sys,os,subprocess,base64,tempfile,math,time,signal
from pathlib import Path
from fractions import Fraction
from quality_control import repair_layout
from common import *
from render_cache import (PROFILES,inputs,input_stamp,snapshot,chunks,concat_manifest,resources,worker_count,atomic_json,project_lock,verify,get_valid,commit,digest)
from playwright.sync_api import sync_playwright
from runtime_budget import Monitor
from render_cache import prune_cache
from typography_cache import cached_plan,save_plan
from pipeline_guard import PipelineError,validate_director,validate_typography,record,sha,require_policy

def die(msg):raise SystemExit(msg)
def flag(argv,name,default):
    if name not in argv:return default
    try:return argv[argv.index(name)+1]
    except IndexError:die(name+' needs a value')
def film_url(p,profile):
    return serve(p)+"/kit/film.html?profile="+profile+("&runtime=instinct" if RUNTIME['low_memory'] else "")
def open_page(pw,p,j,profile):
    return page(pw,film_url(p,profile),require_webgl=False)
def encode(g,A,a,b,dest,profile,threads):
    _,_,crf=PROFILES[profile]
    e=subprocess.Popen(["ffmpeg","-v","error","-y","-threads","1","-f","mjpeg","-framerate",A["fpsFrac"],"-i","-",
      "-vf","scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709","-filter_threads","1",
      "-c:v","libx264","-crf",str(crf),"-preset","veryfast","-g","30","-threads",str(threads),
      "-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709","-color_range","tv",str(dest)],stdin=subprocess.PIPE)
    try:
        # Short batches reduce Python/browser protocol overhead without buffering an entire clip.
        for n in range(a,b,RUNTIME['frame_batch']):
            data=g.evaluate("ns=>window.frames(ns)",list(range(n,min(n+RUNTIME['frame_batch'],b))))
            for frame in data:e.stdin.write(base64.b64decode(frame.split(",",1)[1]))
        e.stdin.close()
        if e.wait()!=0:raise RuntimeError("ffmpeg failed while encoding part")
    except BaseException:
        if e.stdin and not e.stdin.closed:
            try:e.stdin.close()
            except BrokenPipeError:pass
        if e.poll() is None:
            e.terminate()
            try:e.wait(timeout=5)
            except subprocess.TimeoutExpired:e.kill();e.wait()
        raise
def batch(p,j,plan):
    directory=Path(plan['directory']);profile=plan['profile'];A=j['auto']
    with sync_playwright() as pw:
        url=film_url(p,profile);br,g=page(pw,url,require_webgl=False)
        try:
            for i,c in enumerate(plan['chunks']):
                t=time.monotonic()
                tmp=directory/(c['key']+'.'+str(os.getpid())+'.tmp.mp4')
                try:
                    encode(g,A,c['a'],c['b'],tmp,profile,plan['threads'])
                    if input_stamp(p,j,KIT)!=plan['stamp']:raise RuntimeError('Project changed during rendering; checkpoint not saved')
                    commit(directory,c,tmp,profile,A['fpsFrac'])
                    print(f"Saved frames {c['a']}-{c['b']-1} in {time.monotonic()-t:.1f}s",flush=True)
                finally:tmp.unlink(missing_ok=True)
                # Only at a verified checkpoint; never cut quality to avoid pressure.
                if RUNTIME['low_memory'] and i+1<len(plan['chunks']) and resources()['memory_bytes']<256*1024**2:
                    print('Low available memory: releasing Chrome before the next chunk.',flush=True)
                    br.close();br=None;time.sleep(.5)
                    if resources()['memory_bytes']<128*1024**2:
                        raise RuntimeError('Memory pressure remains; completed chunks saved. Retry after memory is available.')
                    br,g=page(pw,url,require_webgl=False)
        finally:
            if br:br.close()
def info(p,j,profile='final'):
    with sync_playwright() as pw:
        br,g=open_page(pw,p,j,profile)
        try:return g.evaluate("INFO"),br.version
        finally:br.close()
def show_info(I):
    for s in I:
        print(f"{s['i']:2d} {s['start']:6.2f}-{s['end']:6.2f} {s['footage'] or '-':7s}{s['prop'] or s.get('broll') or '-':18s}",
              "  !! "+"; ".join(s["warn"]) if s["warn"] else "ok")
def benchmark(p,j,profile):
    A=j['auto'];I,_=info(p,j,profile)
    # Representative heavy/light samples; final benchmark uses real final raster.
    sample=[]
    for heavy in (True,False):
        group=[s for s in I if bool(s['prop'])==heavy]
        if group:
            s=max(group,key=lambda x:x['exactEnd']-x['exactStart'])
            a=min(A['total']-1,round((s['exactStart']+s['exactEnd'])/2*A['fps']))
            sample.extend(range(a,min(A['total'],a+6)))
    sample=sorted(set(sample))
    with sync_playwright() as pw:
        br,g=open_page(pw,p,j,profile)
        try:
            grab(g,sample[0]);t=time.monotonic()
            for n in sample:grab(g,n)
            elapsed=time.monotonic()-t
        finally:br.close()
    result={'profile':profile,'sample_frames':len(sample),'seconds':elapsed,'render_fps':len(sample)/elapsed,
            'single_worker_frame_estimate_seconds':A['total']*elapsed/len(sample),'resources':resources(),'auto_workers':1 if RUNTIME['low_memory'] else worker_count(),'runtime':RUNTIME}
    atomic_json(Path(p)/'render-benchmark.json',result);print(json.dumps(result,indent=2));return result
def final(p,j,dest,argv,profile):
    A=j["auto"];N=A["total"];fps=A['fpsFrac']
    if not os.path.isfile(f"{p}/mix.wav"):die("Missing mix.wav. Run voice.py PROJECT first.")
    root=Path(p)/'.reelkit-render-v8';dest=Path(dest).resolve();dest.parent.mkdir(parents=True,exist_ok=True)
    with project_lock(root):
        start=time.monotonic();timing={}
        # Use full-resolution typography preflight even for preview profiles.
        stamp=input_stamp(p,j,KIT);base=inputs(p,j,KIT);before=snapshot(p,j,KIT,base)
        I,browser=info(p,j);show_info(I)
        timing['preflight_seconds']=round(time.monotonic()-start,3)
        if stamp!=input_stamp(p,j,KIT):raise RuntimeError('Inputs changed during preflight; rerun')
        warnings=[(s["i"],w) for s in I for w in s["warn"]]
        if any(any(x in w for x in ('unknown prop','both footage and prop','unknown transition','unknown camera','unknown lighting','unknown text motion','not increasing','invalid transition','invalid composite','unknown B-roll','unknown overlay')) for _,w in warnings):die("Fix invalid scenes in project.json before rendering.")
        if warnings and "--allow-warnings" not in argv:die("Preflight has warnings. Run check --motion and fix the scenes. If visually reviewed and intentional, use --allow-warnings.")
        r=resources()
        try:jobs=worker_count(flag(argv,'--workers',os.environ.get('REELKIT_WORKERS','auto')),r)
        except ValueError as e:die(str(e))
        if RUNTIME['low_memory']:jobs=1
        # Fixed encoder settings regardless of scheduler; changing cores doesn't invalidate checkpoints.
        threads=1
        encoder=[browser,out(['ffmpeg','-version']),threads,RUNTIME['name']]
        directory=root/profile;directory.mkdir(exist_ok=True)
        # Arbitrary custom modules can read time/random/external project files. Never persist their cache across runs.
        if (Path(p)/'custom.js').exists() or '--no-resume' in argv:base=digest([base,time.time_ns()])
        C=chunks(I,j['scenes'],N,Fraction(fps),base,profile,encoder)
        valid={c['key']:get_valid(directory,c,profile,fps) for c in C}
        missing=[c for c in C if not valid[c['key']]];reused=len(C)-len(missing)
        jobs=min(jobs,max(1,len(missing)))
        print(f"CPU={r['cpu']}, available RAM={r['memory_bytes']/1024**3:.1f}GiB, runtime={RUNTIME['name']}, workers={jobs}, {profile}, cached={reused}/{len(C)}",flush=True)
        def run_workers(tasks,k):
            procs=[]
            # Contiguous ranges retain warmed scene materials/assets in each browser.
            with tempfile.TemporaryDirectory(prefix='plans-',dir=root) as tmp:
                try:
                    for i in range(k):
                        taskfile=Path(tmp)/f'{i}.json'
                        atomic_json(taskfile,{'directory':str(directory),'profile':profile,'threads':threads,
                          'stamp':stamp,'chunks':tasks[len(tasks)*i//k:len(tasks)*(i+1)//k]})
                        procs.append(subprocess.Popen([sys.executable,__file__,p,'_batch',str(taskfile)],env={**os.environ,'REELKIT_RUNTIME':'instinct' if RUNTIME['low_memory'] else 'standard'}))
                    return [proc.wait() for proc in procs]
                finally:
                    for proc in procs:
                        if proc.poll() is None:
                            proc.terminate()
                            try:proc.wait(timeout=10)
                            except subprocess.TimeoutExpired:proc.kill();proc.wait()
        timing['cache_lookup_seconds']=round(time.monotonic()-start-timing['preflight_seconds'],3)
        t=time.monotonic()
        with Monitor() as render_monitor:
            if missing:statuses=run_workers(missing,jobs)
            else:statuses=[]
            if any(statuses):
                left=[c for c in missing if not get_valid(directory,c,profile,fps)]
                if left and (jobs>1 or (RUNTIME['low_memory'] and len(left)<len(missing))):
                    print('Retrying missing chunks with one CPU worker (same resolution and quality).',flush=True)
                    run_workers(left,1)
        timing['render_seconds']=round(time.monotonic()-t,3)
        timing['render_memory']=render_monitor.report()
        if stamp!=input_stamp(p,j,KIT):
            for c in missing:
                for ext in ('.mp4','.json'):(directory/(c['key']+ext)).unlink(missing_ok=True)
            raise RuntimeError('Inputs changed during rendering; rerun')
        paths=[get_valid(directory,c,profile,fps) for c in C]
        if any(v is None for v in paths):raise RuntimeError('Render interrupted; valid chunks saved. Rerun the same final command.')
        # Publish only after checking the exact input snapshot and the final file.
        if before!=snapshot(p,load(p),KIT):raise RuntimeError('Inputs changed during rendering; rerun before publishing.')
        t=time.monotonic()
        with tempfile.TemporaryDirectory(prefix='mux-',dir=directory) as tmp:
            concat=Path(tmp)/'parts.txt'
            # All filenames are hex digests in the parent directory.
            concat.write_text(concat_manifest(['../'+v.name for v in paths],C,fps))
            with tempfile.NamedTemporaryFile(prefix='.reel-',suffix='.mp4',dir=dest.parent,delete=False) as f: mux=Path(f.name)
            try:
                sh(["ffmpeg","-v","error","-y","-f","concat","-safe","0","-i",str(concat),"-i",f"{p}/mix.wav",
                  "-map","0:v","-map","1:a","-c:v","copy","-c:a","aac","-b:a","192k","-af","apad",
                  "-shortest","-movflags","+faststart",str(mux)])
                details=verify(mux,N,profile,fps,audio=True)
                if stamp!=input_stamp(p,j,KIT) or before!=snapshot(p,load(p),KIT):raise RuntimeError('Inputs changed while muxing; rerun')
                os.replace(mux,dest)
            finally:mux.unlink(missing_ok=True)
        timing['mux_seconds']=round(time.monotonic()-t,3)
        cache_report=prune_cache(directory,{c['key'] for c in C},RUNTIME['cache_bytes'])
        atomic_json(Path(p)/('render-report.json' if profile=='final' else 'preview-report.json'),
          {'profile':profile,'resolution':PROFILES[profile][:2],'fps':fps,'frames':N,'workers':jobs,'chunks':len(C),'reused':reused,
           'seconds':time.monotonic()-start,'output':str(dest),'verified':True,'quality_crf':PROFILES[profile][2],
           'runtime':RUNTIME,'timing':timing,'cache':cache_report})
        print("DONE",dest,"frames",N,"duration",details["format"]["duration"],"seconds",flush=True)

def ensure_typography(p,j,force=False):
    if j.get('typography',{}).get('mode')!='adaptive':return 'not_adaptive'
    root=Path(p)/'.reelkit-render-v8'
    with project_lock(root):
        if not force and cached_plan(p,j,KIT):return 'cache_hit'
        before=input_stamp(p,j,KIT)
        print('Typography: analyzing safe negative space (small scene samples)',flush=True)
        with sync_playwright() as pw:
            br,g=open_page(pw,p,j,'instant')
            try:
                # Sequential, bounded samples. No render workers or extra ML models.
                result=g.evaluate('window.typographyPlan()')
            finally:br.close()
        if before!=input_stamp(p,j,KIT):raise RuntimeError('Inputs changed during typography analysis; rerun')
        report=save_plan(p,j,KIT,result)
        print('Typography:',sum(bool(d) for d in result),'scene zones;',sum(bool(d and d.get('review')) for d in result),'need visual attention. LOOK AT',Path(p)/'typography-layout.json',flush=True)
        return 'analyzed'
def main():
    if len(sys.argv)<3:die(__doc__)
    p,c=sys.argv[1:3];p=os.path.abspath(p);argv=sys.argv[3:]
    try:require_policy(p)
    except PipelineError as e:die("Pipeline guard: "+str(e))
    j=load(p);A=j["auto"];F=A["fps"]
    if c=='_batch':
        try:
            validate_director(p,j);validate_typography(p,j)
        except PipelineError as e:die('Pipeline guard: '+str(e))
        def stop(*_):raise SystemExit('Render worker interrupted')
        signal.signal(signal.SIGTERM,stop)
        batch(p,j,json.loads(Path(argv[0]).read_text()));return
    guarded=('final','preview','benchmark','check','still','transitions','typography','cover')
    if c in guarded:
        try:
            validate_director(p,j)
            typography_execution=ensure_typography(p,j,force=c=='typography')
            # ensure_typography may persist official layout/fallback mutations.
            j=load(p);A=j['auto'];F=A['fps']
            validate_director(p,j);tr=validate_typography(p,j)
            record(p,'typography_engine',operation=c,execution=typography_execution,layout_sha256=sha(Path(p)/'typography-layout.json'),scene_count=len(tr.get('scenes',[])),config=j.get('typography'))
        except PipelineError as e:die('Pipeline guard: '+str(e))
    if c=='typography':return
    if c in ('final','preview','benchmark'):
        profile=flag(argv,'--profile','draft' if c=='preview' else 'final')
        if profile not in PROFILES:die('Unknown profile: '+profile)
        if c=='final' and (profile!='final' or '--draft' in argv):die('Final always uses the full 1080x1920 profile. Use preview instead.')
        if c=='preview' and profile=='final':die('Use final for the full-quality profile.')
        if c=='benchmark':benchmark(p,j,profile);return
        if not argv:die('Specify an output MP4')
        final(p,j,argv[0],argv[1:],profile)
        record(p,'official_renderer',operation=c,profile=profile,output=str(Path(argv[0]).resolve()),output_sha256=sha(Path(argv[0])))
        return
    if c=="cover":
        if not j.get("cover"):die('Add "cover" to project.json first, see references/scenes.md')
        if not argv:die("Specify an output JPG")
        with sync_playwright() as pw:
            br,g=open_page(pw,p,j,"final")
            try:
                z=g.evaluate("cover()");Path(argv[0]).write_bytes(base64.b64decode(z["u"].split(",")[1]));print("LOOK AT",argv[0],*z["warn"])
            finally:br.close()
        record(p,'official_renderer',operation='cover',output=str(Path(argv[0]).resolve()),output_sha256=sha(Path(argv[0])))
        return
    if c not in ("check","still","transitions"):die(__doc__)
    os.makedirs(f"{p}/st",exist_ok=True)
    with sync_playwright() as pw:
        profile=flag(argv,'--profile','final')
        if profile not in PROFILES:die('Unknown profile')
        if '--repair-layout' in argv:profile='final'
        url=film_url(p,profile)
        br,g=page(pw,url,require_webgl=False);I=g.evaluate("INFO");L=[]
        if c=="check" and "--repair-layout" in argv:
            fixes=[]
            for _ in range(2):
                change=repair_layout(j,I)
                if not change:break
                fixes.extend(change);save(p,j);br.close();br,g=page(pw,url,require_webgl=False);I=g.evaluate("INFO")
            Path(f"{p}/qc-layout-repairs.json").write_text(json.dumps({'repairs':fixes,'remaining':[{ 'scene':s['i'],'warnings':s['warn']} for s in I if s['warn']],'note':'Measured layout only; host must review rendered contact sheet and transitions.'},indent=2,ensure_ascii=False))

        try:
            if c=="check":
                show_info(I)
                # docs/CAPTION-RULES.md is binding: the build stops here when a
                # caption rule is broken, with the rule named.
                import caption_rules as CR
                violations=CR.check_engine()+CR.check(j,I)
                for v in violations:
                    print(f"CAPTION RULE {v['rule']} — scene {v['scene'] or '-'}: {v['detail']}")
                if violations:
                    die(f"{len(violations)} caption-rule violation(s); see docs/CAPTION-RULES.md")
                unused=CR.unused_capabilities(j)
                for r in unused:
                    print(f"UNUSED CAPABILITY {r['capability']} — {r['what']} (decide: use it or say why not)")
                phases=[.24,.55,.81] if "--motion" in argv else [.76]
                T=[s["start"]+(s["end"]-s["start"])*ph for s in I for ph in phases]
            elif c=="transitions":
                show_info(I);T=[]
                for s in I[1:]:
                    a=s['start'];pre=s.get('transitionBefore',.16);post=s.get('transitionAfter',.26)
                    T.extend([a-pre-1/F,a-pre,(a-pre+a+post)/2,a+post,a+post+1/F])
                if not T:T=[0]
                Path(f"{p}/transitions.json").write_text(json.dumps(I,indent=2,ensure_ascii=False))
            else:T=[float(x) for k,x in enumerate(argv) if x!="--profile" and (k==0 or argv[k-1]!="--profile")]
            if not T:die("Specify at least one time in output seconds")
            captured={}
            def capture(kind,times):
                files=[]
                for k,t in enumerate(times):
                    n=max(0,min(A["total"]-1,round(t*F)));f=Path(p)/'st'/f'{kind}{k}.jpg'
                    if n not in captured:
                        f.write_bytes(grab(g,n));captured[n]=f
                    elif captured[n]!=f:
                        shutil.copyfile(captured[n],f)
                    files.append(str(f))
                return files
            L=capture(c,T)
            sheet(L,f"{p}/{c}.jpg",min(5 if c=="transitions" else 6,len(L)),270 if c=="transitions" else 390);print("LOOK AT",f"{p}/{c}.jpg");
            if c=="check":
                Path(f"{p}/qc-layout.json").write_text(json.dumps(I,indent=2,ensure_ascii=False))
                if "--with-transitions" in argv:
                    times=[]
                    for s in I[1:]:
                        a=s['start'];pre=s.get('transitionBefore',.16);post=s.get('transitionAfter',.26)
                        times.extend([a-pre-1/F,a-pre,(a-pre+a+post)/2,a+post,a+post+1/F])
                    files=capture("transitions",times or [0])
                    sheet(files,f"{p}/transitions.jpg",min(5,len(files)),270)
                    Path(f"{p}/transitions.json").write_text(json.dumps(I,indent=2,ensure_ascii=False))
                    print("LOOK AT",f"{p}/transitions.jpg",flush=True)
        finally:br.close()
    record(p,'render_qc',operation=c,output=str(Path(p)/f'{c}.jpg'))

if __name__=="__main__":main()
