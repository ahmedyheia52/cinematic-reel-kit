"""Shared paths and helpers. The speech model lives in $REELKIT (default ~/.reelkit), everything else inside the skill; every video gets its own project folder."""
import os,json,subprocess,shutil,threading,http.server,functools,base64,urllib.parse
from runtime_budget import limit_native_threads,policy,ffmpeg_threads
RUNTIME=limit_native_threads()
from fractions import Fraction
KIT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));HOME=os.environ.get("REELKIT",os.path.expanduser("~/.reelkit"));MODELS=f"{KIT}/models";LIB=f"{KIT}/vendor";WHISPER=f"{HOME}/whisper-small";BIN=f"{HOME}/bin";os.environ["PATH"]+=os.pathsep+BIN
def bounded_cmd(c):
    if isinstance(c,(list,tuple)) and c and os.path.basename(str(c[0]))=='ffmpeg' and RUNTIME['low_memory']:
        # Decoder threads before input, output encoder thread cap before output.
        return [c[0],*ffmpeg_threads(),*c[1:-1],'-threads','1',c[-1]]
    return c
def sh(c,**k): return subprocess.run(bounded_cmd(c),shell=isinstance(c,str),check=True,**k)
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
    with open(f"{p}/project.json",encoding='utf-8') as f:j=json.load(f)
    A=j.get("auto",{})
    if "tail" in A:   # the end card adds its own seconds
        o=j.get("outro") or {};n=A["speech"]+round(A["tail"]*A["fps"])+(round(o.get("dur",2.4)*A["fps"]) if o else 0)
        if n!=A["total"]: A["total"]=n;save(p,j)
    return j
def save(p,j):
    with open(f"{p}/project.json","w",encoding='utf-8') as f:json.dump(j,f,ensure_ascii=False,indent=1)
def fpsarg(j): return j["auto"]["fpsFrac"]
def serve(p):
    class H(http.server.SimpleHTTPRequestHandler):
        def translate_path(s,u):
            u=urllib.parse.unquote(u.split("?")[0]);r=(LIB,u[5:]) if u.startswith("/lib/") else (f"{KIT}/engine",u[5:]) if u.startswith("/kit/") else (p,u[1:])
            root=os.path.realpath(r[0]);f=os.path.realpath(os.path.join(root,r[1]))
            try: return f if os.path.commonpath([root,f])==root else os.path.join(root,".missing")
            except ValueError: return os.path.join(root,".missing")
        def log_message(s,*a): pass
        def end_headers(s):
            # Only within this private, per-launch server; artifacts never leave localhost.
            path=s.path.split("?",1)[0]
            s.send_header("Cache-Control","private, max-age=3600" if path.startswith(("/q/","/p/","/broll/","/lib/")) else "no-store")
            super().end_headers()
    H.extensions_map={**H.extensions_map,".js":"text/javascript",".woff2":"font/woff2"}
    s=http.server.ThreadingHTTPServer(("127.0.0.1",0),H);threading.Thread(target=s.serve_forever,daemon=True).start();return f"http://127.0.0.1:{s.server_address[1]}"
def chrome_candidates():
    # Explicit path, workspace-supplied Chromium, installed system Chrome,
    # then Playwright's own browser. A dead system wrapper must not block
    # setup's bundled Chromium fallback.
    override=os.environ.get("REELKIT_CHROME")
    if override:
        if not os.path.isfile(override): raise RuntimeError("REELKIT_CHROME does not exist: "+override)
        return [override]
    result=[]
    for c in (f"{BIN}/chromium","google-chrome","google-chrome-stable","chromium","chromium-browser"):
        path=shutil.which(c)
        if path and path not in result: result.append(path)
    return result+[None]
def chrome(): return chrome_candidates()[0]
def launch(pw,require_webgl=True):
    if os.path.exists(f"{BIN}/libEGL.so") or os.path.exists(f"{BIN}/lib"): os.environ["LD_LIBRARY_PATH"]=f"{BIN}:{BIN}/lib:"+os.environ.get("LD_LIBRARY_PATH","")
    errors=[]
    for executable in chrome_candidates():
        b=None
        try:
            b=pw.chromium.launch(executable_path=executable,timeout=25000,args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--no-sandbox","--disable-dev-shm-usage",*(["--renderer-process-limit=1","--disable-background-networking","--disable-extensions"] if RUNTIME['low_memory'] else [])])
            if not require_webgl:return b
            p=b.new_page()
            try: ok=p.evaluate("!!document.createElement('canvas').getContext('webgl2')")
            finally: p.close()
            if ok: return b
            b.close();errors.append(f"{executable}: no WebGL2")
        except Exception as e:
            if b:
                try:b.close()
                except Exception:pass
            errors.append(f"{executable or 'Playwright'}: {str(e).splitlines()[0]}")
    raise RuntimeError("No WebGL2 browser available. Run setup.py or set REELKIT_CHROME. "+"; ".join(errors))
def page(pw,url,w=1080,h=1920,require_webgl=True):
    b=launch(pw,require_webgl);g=b.new_page(viewport=dict(width=w,height=h));errors=[]
    g.on("console",lambda m:print("PAGE:",m.text[:300],flush=True) if m.type=="error" and "404" not in m.text else None)
    def failed(e):
        errors.append(str(e));print("PAGE ERROR:",str(e)[:600],flush=True)
    g.on("pageerror",failed)
    try:
        g.goto(url)
        for _ in range(480):
            if errors: raise RuntimeError("Renderer initialization failed: "+errors[0])
            if g.evaluate("!!window.READY"): return b,g
            g.wait_for_timeout(250)
        raise RuntimeError("Renderer initialization timed out")
    except Exception:
        b.close();raise
def grab(g,n): return base64.b64decode(g.evaluate(f"frame({n})").split(",",1)[1])
def sheet(files,dst,cols,w):
    """Decode and resize one source at a time, never retain a stack of full frames."""
    from PIL import Image
    if not files:raise ValueError('No frames for contact sheet')
    with Image.open(files[0]) as first:h=round(first.height*w/first.width)
    with Image.new("RGB",(cols*(w+6),-(-len(files)//cols)*(h+6)),"white") as S:
        for i,x in enumerate(files):
            with Image.open(x) as im:
                if im.mode=="RGBA":
                    with Image.new("RGBA",im.size,(15,120,78,255)) as back:
                        with Image.alpha_composite(back,im) as merged: rgb=merged.convert("RGB")
                else:rgb=im.convert("RGB")
                with rgb:
                    with rgb.resize((w,h)) as thumb:S.paste(thumb,(i%cols*(w+6)+3,i//cols*(h+6)+3))
        S.save(dst,quality=88)

def cutout_edge_ramp(h, w, fraction=.05, minimum=24):
    """Alpha ramp for a cut-out frame: the source video's own border is not a
    body outline, so where the person runs off the edge the mask fades out
    instead of ending in a dead-straight line. Returns float32 h*w in 0..1."""
    import numpy as _np
    fb = max(int(minimum), int(w * fraction))
    ramp = _np.ones((h, w), _np.float32)
    line = _np.linspace(0, 1, fb, dtype=_np.float32)
    ramp[:, :fb] = _np.minimum(ramp[:, :fb], line[None, :])
    ramp[:, -fb:] = _np.minimum(ramp[:, -fb:], line[::-1][None, :])
    ramp[:fb, :] = _np.minimum(ramp[:fb, :], line[:, None])
    ramp[-fb:, :] = _np.minimum(ramp[-fb:, :], line[::-1][:, None])
    return ramp
