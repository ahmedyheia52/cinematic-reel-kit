"""STEP 5. python3 render.py PROJECT_DIR cover OUT.jpg       the cover image (needs "cover" in project.json)
           python3 render.py PROJECT_DIR check            layout warnings + check.jpg (the fullest moment of every scene). Always do this first and look at it.
           python3 render.py PROJECT_DIR still 3.2 7.5     frames at these output seconds -> still.jpg
           python3 render.py PROJECT_DIR final OUT.mp4      full render with mix.wav (about 0.5 s per frame, two workers)"""
import sys,os,subprocess,base64
from common import *
p,c=sys.argv[1:3];p=os.path.abspath(p);j=load(p);A=j["auto"];F=A["fps"]
def pages(a,b,o):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        br,g=page(pw,serve(p)+"/kit/film.html");e=subprocess.Popen(["ffmpeg","-v","error","-y","-f","mjpeg","-framerate",A["fpsFrac"],"-i","-","-vf","scale=out_color_matrix=bt709:out_range=tv,format=yuv420p","-c:v","libx264","-crf","15","-preset","veryfast","-g","30","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709",o],stdin=subprocess.PIPE)
        for n in range(a,b):
            e.stdin.write(grab(g,n))
            if n%120==0: print("frame",n,flush=True)
        e.stdin.close();assert e.wait()==0
if c=="_part": pages(int(sys.argv[3]),int(sys.argv[4]),sys.argv[5])
elif c=="cover":
    from playwright.sync_api import sync_playwright
    assert j.get("cover"),'add "cover" to project.json first, see references/scenes.md'
    with sync_playwright() as pw: br,g=page(pw,serve(p)+"/kit/film.html");z=g.evaluate("cover()");open(sys.argv[3],"wb").write(base64.b64decode(z["u"].split(",")[1]));print("LOOK AT",sys.argv[3],*z["warn"])
elif c=="final":
    N=A["total"];h=N//2;P=[subprocess.Popen([sys.executable,__file__,p,"_part",str(a),str(b),f"{p}/r{k}.mp4"]) for k,(a,b) in enumerate(((0,h),(h,N)))]
    assert all(x.wait()==0 for x in P);open(f"{p}/r.txt","w").write("file r0.mp4\nfile r1.mp4\n");sh(["ffmpeg","-v","error","-y","-f","concat","-i",f"{p}/r.txt","-i",f"{p}/mix.wav","-map","0:v","-map","1:a","-c:v","copy","-c:a","aac","-b:a","192k","-shortest","-movflags","+faststart",f"{p}/reel.mp4"])
    sh(["ffmpeg","-v","error","-y","-i",f"{p}/reel.mp4","-c:v","libx264","-crf","19","-preset","veryfast","-pix_fmt","yuv420p","-c:a","copy","-movflags","+faststart",sys.argv[3]]);print("DONE",sys.argv[3],out(["ffprobe","-v","error","-count_packets","-select_streams","v","-show_entries","stream=nb_read_packets:format=duration,size","-of","csv",sys.argv[3]]),"expected frames",N)
else:
    from playwright.sync_api import sync_playwright
    os.makedirs(f"{p}/st",exist_ok=True)
    with sync_playwright() as pw:
        br,g=page(pw,serve(p)+"/kit/film.html");I=g.evaluate("INFO");L=[]
        if c=="check":
            for s in I: print(f"{s['i']:2d} {s['start']:6.2f}-{s['end']:6.2f} {s['footage'] or '-':7s}{s['prop'] or '-':13s}","  !! "+"; ".join(s["warn"]) if s["warn"] else "ok")
            T=[max(s["start"]+.4,s["end"]-.22) for s in I]
        else: T=[float(x) for x in sys.argv[3:]]
        for k,t in enumerate(T): n=min(A["total"]-1,round(t*F));f=f"{p}/st/{c}{k}.jpg";open(f,"wb").write(grab(g,n));L.append(f)
        sheet(L,f"{p}/{c}.jpg",min(6,len(L)),390);print("LOOK AT",f"{p}/{c}.jpg")
