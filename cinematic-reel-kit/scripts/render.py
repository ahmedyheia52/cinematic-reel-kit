"""STEP 5. python3 render.py PROJECT_DIR cover OUT.jpg
           python3 render.py PROJECT_DIR check [--motion]
           python3 render.py PROJECT_DIR still 3.2 7.5
           python3 render.py PROJECT_DIR final OUT.mp4 [--workers 1|2] [--allow-warnings]

The final render preflights project timings before starting workers, encodes each
part once, and muxes the validated voice mix without a second lossy video encode.
"""
import sys,os,subprocess,base64,tempfile,math
from quality_control import repair_layout
from pathlib import Path
from common import *
from playwright.sync_api import sync_playwright

def die(msg):raise SystemExit(msg)

def pages(p,A,a,b,dest,draft=False):
    with sync_playwright() as pw:
        br,g=page(pw,serve(p)+"/kit/film.html"+("?draft=1" if draft else ""))
        e=subprocess.Popen(["ffmpeg","-v","error","-y","-f","mjpeg","-framerate",A["fpsFrac"],"-i","-",
          "-vf","scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
          "-c:v","libx264","-crf","23" if draft else "18","-preset","veryfast","-g","30","-threads","2",
          "-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709",dest],stdin=subprocess.PIPE)
        try:
            for n in range(a,b):
                e.stdin.write(grab(g,n))
                if n%120==0: print("frame",n,flush=True)
            e.stdin.close()
            if e.wait()!=0:raise RuntimeError("ffmpeg failed while encoding part")
        except BaseException:
            if e.stdin and not e.stdin.closed:e.stdin.close()
            if e.poll() is None:e.terminate();e.wait()
            raise
        finally:br.close()

def info(p):
    with sync_playwright() as pw:
        br,g=page(pw,serve(p)+"/kit/film.html")
        try:return g.evaluate("INFO")
        finally:br.close()

def show_info(I):
    for s in I:
        print(f"{s['i']:2d} {s['start']:6.2f}-{s['end']:6.2f} {s['footage'] or '-':7s}{s['prop'] or s.get('broll') or '-':18s}",
              "  !! "+"; ".join(s["warn"]) if s["warn"] else "ok")

def footage_aspect(p,j):
    """Hard check: no footage mode may stretch the prepared frame. The clip keeps its own aspect;
    any leftover space is filled with colour, never by distorting the image."""
    from PIL import Image
    A=j.get("auto",{});CB=A.get("card") or [0,60,1080,1150];issues=[];seen={}
    FS=j.get("frameset") or "q";D={"page":"f","card":FS,"full":FS,"cutout":"p"}
    for i,s in enumerate(j.get("scenes",[])):
        m=s.get("footage")
        if m not in D:continue
        d=D[m]
        if d not in seen:
            files=sorted(os.listdir(f"{p}/{d}")) if os.path.isdir(f"{p}/{d}") else []
            if not files:issues.append(f"Scene {i+1}: footage '{m}' needs {d}/ frames and none exist");seen[d]=None;continue
            seen[d]=Image.open(f"{p}/{d}/{files[0]}").size
        sz=seen[d]
        if not sz:continue
        src=sz[0]/sz[1]
        if m in ("page","full"):drawn=src           # page draws native, full covers and crops: neither stretches
        elif m=="cutout":drawn=1080/1920
        else:
            w=920;h=min(1000,w*CB[3]/CB[2]);drawn=w/h
        if abs(drawn-src)/src>0.005:
            issues.append(f"Scene {i+1}: '{m}' would stretch the footage (source {src:.3f} vs drawn {drawn:.3f})")
    return issues

def final(p,j,dest,argv):
    A=j["auto"];N=A["total"]
    if not os.path.isfile(f"{p}/mix.wav"):die("Missing mix.wav. Run voice.py PROJECT first.")
    asp=footage_aspect(p,j)
    if asp:
        print("FOOTAGE ASPECT CHECK FAILED:");[print("  "+x) for x in asp]
        if "--allow-stretch" not in argv:die("Refusing to render stretched footage. Use the page mode (clip at its own size) or fix the prepared frames; --allow-stretch overrides deliberately.")
    I=info(p);show_info(I)
    warnings=[(s["i"],w) for s in I for w in s["warn"]]
    if any(any(x in w for x in ('unknown prop','both footage and prop','unknown transition','unknown camera','unknown lighting','unknown text motion','not increasing','invalid transition','invalid composite','unknown B-roll','unknown overlay')) for _,w in warnings):die("Fix invalid scenes in project.json before rendering.")
    if warnings and "--allow-warnings" not in argv:die("Preflight has warnings. Run check --motion and fix the scenes. If visually reviewed and intentional, use --allow-warnings.")
    try:
        jobs=int(argv[argv.index("--workers")+1]) if "--workers" in argv else int(os.environ.get("REELKIT_WORKERS","2"))
    except (ValueError,IndexError):die("--workers must be an integer")
    jobs=max(1,min(4,jobs,N));parts=[(N*k//jobs,N*(k+1)//jobs) for k in range(jobs)]
    dest=os.path.abspath(dest);os.makedirs(os.path.dirname(dest),exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="render-",dir=p) as tmp:
        procs=[]
        try:
            for k,(a,b) in enumerate(parts):
                procs.append(subprocess.Popen([sys.executable,__file__,p,"_part",str(a),str(b),f"{tmp}/part{k}.mp4",*(["--draft"] if "--draft" in argv else [])]))
            statuses=[proc.wait() for proc in procs]
            if any(statuses):raise RuntimeError(f"One or more render workers failed: {statuses}")
        finally:
            for proc in procs:
                if proc.poll() is None:proc.terminate();proc.wait()
        concat=f"{tmp}/parts.txt";Path(concat).write_text("".join(f"file part{k}.mp4\n" for k in range(jobs)))
        mux=f"{tmp}/output.mp4"
        sh(["ffmpeg","-v","error","-y","-f","concat","-safe","0","-i",concat,"-i",f"{p}/mix.wav",
          "-map","0:v","-map","1:a","-c:v","copy","-c:a","aac","-b:a","192k","-af","apad",
          "-shortest","-movflags","+faststart",mux])
        shutil.copyfile(mux,dest)
        raw=out(["ffprobe","-v","error","-count_packets","-select_streams","v","-show_entries","stream=nb_read_packets:format=duration,size","-of","json",dest])
        details=json.loads(raw);count=int(details["streams"][0]["nb_read_packets"])
        if count!=N:raise RuntimeError(f"Video has {count} frames, expected {N}: inspect output before publishing.")
        print("DONE",dest,"frames",count,"duration",details["format"]["duration"],"seconds",flush=True)

def main():
    if len(sys.argv)<3:die(__doc__)
    p,c=sys.argv[1:3];p=os.path.abspath(p);argv=sys.argv[3:];j=load(p);A=j["auto"];F=A["fps"]
    if c=="_part":
        pages(p,A,int(argv[0]),int(argv[1]),argv[2],"--draft" in argv);return
    if c in ("final","preview"):
        if not argv:die("Specify an output MP4")
        final(p,j,argv[0],argv[1:]+(["--draft"] if c=="preview" else []));return
    if c=="cover":
        if not j.get("cover"):die('Add "cover" to project.json first, see references/scenes.md')
        if not argv:die("Specify an output JPG")
        with sync_playwright() as pw:
            br,g=page(pw,serve(p)+"/kit/film.html")
            try:
                z=g.evaluate("cover()");Path(argv[0]).write_bytes(base64.b64decode(z["u"].split(",")[1]));print("LOOK AT",argv[0],*z["warn"])
            finally:br.close()
        return
    if c not in ("check","still","transitions"):die(__doc__)
    asp=footage_aspect(p,j)
    if asp:print("FOOTAGE ASPECT CHECK FAILED:");[print("  "+x) for x in asp]
    else:print("footage aspect check: ok")
    os.makedirs(f"{p}/st",exist_ok=True)
    with sync_playwright() as pw:
        url=serve(p)+"/kit/film.html"
        br,g=page(pw,url);I=g.evaluate("INFO");L=[]
        if c=="check" and "--repair-layout" in argv:
            fixes=[]
            for _ in range(2):
                change=repair_layout(j,I)
                if not change:break
                fixes.extend(change);save(p,j);br.close();br,g=page(pw,url);I=g.evaluate("INFO")
            Path(f"{p}/qc-layout-repairs.json").write_text(json.dumps({'repairs':fixes,'remaining':[{ 'scene':s['i'],'warnings':s['warn']} for s in I if s['warn']],'note':'Measured layout only; host must review rendered contact sheet and transitions.'},indent=2,ensure_ascii=False))

        try:
            if c=="check":
                show_info(I)
                phases=[.24,.55,.81] if "--motion" in argv else [.76]
                T=[s["start"]+(s["end"]-s["start"])*ph for s in I for ph in phases]
            elif c=="transitions":
                show_info(I);T=[]
                for s in I[1:]:
                    a=s['start'];pre=s.get('transitionBefore',.16);post=s.get('transitionAfter',.26)
                    T.extend([a-pre-1/F,a-pre,(a-pre+a+post)/2,a+post,a+post+1/F])
                if not T:T=[0]
                Path(f"{p}/transitions.json").write_text(json.dumps(I,indent=2,ensure_ascii=False))
            else:T=[float(x) for x in argv]
            if not T:die("Specify at least one time in output seconds")
            for k,t in enumerate(T):
                n=max(0,min(A["total"]-1,round(t*F)));f=f"{p}/st/{c}{k}.jpg"
                Path(f).write_bytes(grab(g,n));L.append(f)
            sheet(L,f"{p}/{c}.jpg",min(5 if c=="transitions" else 6,len(L)),270 if c=="transitions" else 390);print("LOOK AT",f"{p}/{c}.jpg");
            if c=="check":Path(f"{p}/qc-layout.json").write_text(json.dumps(I,indent=2,ensure_ascii=False))
        finally:br.close()

if __name__=="__main__":main()
