"""Shared paths and helpers. The speech model lives in $REELKIT (default ~/.reelkit), everything else inside the skill; every video gets its own project folder."""
import os,json,subprocess,shutil,threading,http.server,functools,base64,urllib.parse
from fractions import Fraction
KIT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));HOME=os.environ.get("REELKIT",os.path.expanduser("~/.reelkit"));MODELS=f"{KIT}/models";LIB=f"{KIT}/vendor";WHISPER=f"{HOME}/whisper-small";BIN=f"{HOME}/bin";os.environ["PATH"]+=os.pathsep+BIN
def sh(c,**k): return subprocess.run(c,shell=isinstance(c,str),check=True,**k)
def out(c): return subprocess.run(c,shell=isinstance(c,str),capture_output=True,text=True).stdout.strip()
def passthrough():   # the option was renamed in ffmpeg 5.1
    return ["-fps_mode","passthrough"] if "fps_mode" in out("ffmpeg -hide_banner -h full 2>/dev/null | grep -m1 fps_mode") else ["-vsync","0"]
def probe(f):
    d=json.loads(out(["ffprobe","-v","error","-show_streams","-show_format","-of","json",f]));v=next(s for s in d["streams"] if s["codec_type"]=="video")
    w,h=v["width"],v["height"];rot=0
    for s in v.get("side_data_list",[]): rot=int(s.get("rotation",0)) or rot
    if abs(rot)%180==90: w,h=h,w
    r=Fraction(v["avg_frame_rate"] if v.get("avg_frame_rate","0/0")!="0/0" else v["r_frame_rate"])
    return dict(w=w,h=h,fps=float(r),dur=float(d["format"]["duration"]),audio=any(s["codec_type"]=="audio" for s in d["streams"]),hdr=v.get("color_transfer","") in("arib-std-b67","smpte2084"))
def load(p):
    j=json.load(open(f"{p}/project.json"));A=j.get("auto",{})
    if "tail" in A:   # the end card adds its own seconds
        o=j.get("outro") or {};n=A["speech"]+round(A["tail"]*A["fps"])+(round(o.get("dur",2.4)*A["fps"]) if o else 0)
        if n!=A["total"]: A["total"]=n;save(p,j)
    return j
def save(p,j): json.dump(j,open(f"{p}/project.json","w"),ensure_ascii=False,indent=1)
def fpsarg(j): return j["auto"]["fpsFrac"]
def serve(p):
    class H(http.server.SimpleHTTPRequestHandler):
        def translate_path(s,u):
            u=urllib.parse.unquote(u.split("?")[0]);r=(LIB,u[5:]) if u.startswith("/lib/") else (f"{KIT}/engine",u[5:]) if u.startswith("/kit/") else (p,u[1:])
            f=os.path.normpath(os.path.join(r[0],r[1]));return f if f.startswith(os.path.normpath(r[0])) else r[0]
        def log_message(s,*a): pass
        def end_headers(s): s.send_header("Cache-Control","no-store");super().end_headers()
    H.extensions_map={**H.extensions_map,".js":"text/javascript",".woff2":"font/woff2"}
    s=http.server.ThreadingHTTPServer(("127.0.0.1",0),H);threading.Thread(target=s.serve_forever,daemon=True).start();return f"http://127.0.0.1:{s.server_address[1]}"
def chrome():
    for c in("google-chrome","google-chrome-stable","chromium","chromium-browser"):
        if shutil.which(c): return shutil.which(c)
    return None
def launch(pw):
    if os.path.exists(f"{BIN}/libEGL.so") or os.path.exists(f"{BIN}/lib"): os.environ["LD_LIBRARY_PATH"]=f"{BIN}:{BIN}/lib:"+os.environ.get("LD_LIBRARY_PATH","")
    return pw.chromium.launch(executable_path=chrome(),args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--no-sandbox"])
def page(pw,url,w=1080,h=1920):
    b=launch(pw);g=b.new_page(viewport=dict(width=w,height=h))
    g.on("console",lambda m:print("PAGE:",m.text[:300],flush=True) if m.type=="error" and "404" not in m.text else None);g.on("pageerror",lambda e:print("PAGE ERROR:",str(e)[:600],flush=True))
    g.goto(url);g.wait_for_function("window.READY",timeout=120000);return b,g
def grab(g,n): return base64.b64decode(g.evaluate(f"frame({n})").split(",",1)[1])
def sheet(files,dst,cols,w):
    from PIL import Image
    I=[(lambda x:Image.alpha_composite(Image.new("RGBA",x.size,(15,120,78,255)),x).convert("RGB") if x.mode=="RGBA" else x.convert("RGB"))(Image.open(f)) for f in files];h=round(I[0].height*w/I[0].width);S=Image.new("RGB",(cols*(w+6),-(-len(I)//cols)*(h+6)),"white")
    for i,x in enumerate(I): S.paste(x.resize((w,h)),(i%cols*(w+6)+3,i//cols*(h+6)+3))
    S.save(dst,quality=88)
