"""STEP 0. python3 setup.py      Checks the machine and gets what is missing. Safe to run again.
Already inside the skill: 3D library, fonts, person cut-out model, voice isolation model, laptop scene.
Only fetched when missing: Python packages, Whisper small model and official optional Arabic Vosk model. No audio is uploaded."""
import sys,os,subprocess,shutil,tarfile,io,hashlib,urllib.request,importlib.util,time
from common import *
R="https://registry.npmjs.org/";SHA="ca732cb1379efc49417d028465f543d83a39de2c61f3027678de103dc404ce73"
MIRRORS=[("@tabatajahoda/clapia-whisper-small-p","model.bin.part%d"),("@skillninja/shortmovie-telop-model-p","model.bin.part%d"),("bdigital-whisper-small-fr-p","model.bin.part%02d")]
def get(u):
    for k in range(3):
        try: return urllib.request.urlopen(u,timeout=180).read()
        except Exception as e: err=e;time.sleep(2*k+1)
    raise err
def tgz(name,ver="1.0.0"): return tarfile.open(fileobj=io.BytesIO(get(f"{R}{name}/-/{name.split('/')[-1]}-{ver}.tgz")),mode="r:gz")
def pip(*p):
    c=[sys.executable,"-m","pip","install","-q",*p]
    if subprocess.run(c,capture_output=True).returncode: subprocess.run(c+["--break-system-packages"],check=True)
def python_packages():
    need={"numpy":"numpy","PIL":"pillow","cv2":"opencv-python-headless","onnxruntime":"onnxruntime","scipy":"scipy","playwright":"playwright","sherpa_onnx":"sherpa-onnx","faster_whisper":"faster-whisper"};m=[v for k,v in need.items() if importlib.util.find_spec(k) is None]
    if m: print("installing",*m,flush=True);pip(*m)
def ffmpeg():
    os.makedirs(BIN,exist_ok=True)
    for t,p,v in(("ffmpeg","@ffmpeg-installer/linux-x64","4.1.0"),("ffprobe","@ffprobe-installer/linux-x64","5.2.0")):
        if shutil.which(t): continue
        print("getting",t,flush=True);z=tgz(p,v);b=z.extractfile(f"package/{t}").read();open(f"{BIN}/{t}","wb").write(b);os.chmod(f"{BIN}/{t}",0o755)
def speech():
    configured=os.environ.get('REELKIT_WHISPER_MODEL')
    if configured:
        if os.path.isfile(os.path.join(configured,'model.bin')):
            print('Using configured local ASR model:',configured)
        else:print('WARNING: configured local ASR model is missing; not substituting another model:',configured)
        return
    f=f"{WHISPER}/model.bin"
    if os.path.exists(f) and os.path.getsize(f)==248203797: return
    os.makedirs(WHISPER,exist_ok=True)
    for name,part in MIRRORS:
        try:
            print("speech model from",name,flush=True);h=hashlib.sha256()
            with open(f+".tmp","wb") as o:
                for i in range(4):
                    z=tgz(f"{name}{i}");b=z.extractfile("package/"+part%i).read();o.write(b);h.update(b)
                    if i==0:
                        for n in("config","tokenizer","vocabulary","preprocessor_config"): open(f"{WHISPER}/{n}.json","wb").write(z.extractfile(f"package/{n}.json").read())
            if h.hexdigest()!=SHA: raise ValueError("checksum does not match")
            os.rename(f+".tmp",f);return
        except Exception as e: print("  failed:",str(e)[:150],flush=True)
    print("!! Speech model not available. Everything else works: ask the user for a transcript with times (SRT), then transcribe.py PROJECT --srt FILE")
def browser():
    from playwright.sync_api import sync_playwright
    def ok():
        try:
            with sync_playwright() as p: b=launch(p);v=b.new_page().evaluate("!!document.createElement('canvas').getContext('webgl2')");b.close();return v
        except Exception: return False
    if ok(): return
    print("no usable browser, trying Playwright's",flush=True);subprocess.run([sys.executable,"-m","playwright","install","chromium"],capture_output=True)
    if ok(): return
    print("getting Chromium from npm",flush=True);z=tgz("@sparticuz/chromium","131.0.1");os.makedirs(BIN,exist_ok=True)
    pip("brotli");import importlib;importlib.invalidate_caches();import brotli
    open(f"{BIN}/chromium","wb").write(brotli.decompress(z.extractfile("package/bin/chromium.br").read()));os.chmod(f"{BIN}/chromium",0o755)
    for t in("swiftshader","al2023"): tarfile.open(fileobj=io.BytesIO(brotli.decompress(z.extractfile(f"package/bin/{t}.tar.br").read()))).extractall(BIN,filter="data")
    print("browser ready" if ok() else "!! No browser with WebGL could be started. Install Chrome or Chromium, then run setup.py again.")
if __name__=="__main__":
    if "--asr-only" in sys.argv:
        from asr_setup import prepare_vosk
        missing=[p for m,p in (("numpy","numpy"),("faster_whisper","faster-whisper")) if importlib.util.find_spec(m) is None]
        try:
            if missing:pip(*missing)
            speech()
        except Exception as e: print("WARNING: Whisper setup unavailable:",str(e)[:160])
        vosk_ok=prepare_vosk()
        whisper_ok=os.path.isfile(os.path.join(os.environ.get("REELKIT_WHISPER_MODEL",WHISPER),"model.bin"))
        print("ASR SETUP:",{"whisper":whisper_ok,"vosk":vosk_ok})
        sys.exit(0 if whisper_ok and vosk_ok else 2)
    elif "--preview-only" in sys.argv:
        missing=[name for mod,name in (("PIL","pillow"),("playwright","playwright")) if importlib.util.find_spec(mod) is None]
        if missing:pip(*missing)
        browser();print("PREVIEW READY",HOME)
    else:
        python_packages();ffmpeg();speech()
        if "--single-asr" not in sys.argv:
            from asr_setup import prepare_vosk
            prepare_vosk()
        browser();print("READY",HOME)
