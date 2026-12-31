"""STEP 1. Look before designing.  python3 inspect_clip.py VIDEO PROJECT_DIR
Creates PROJECT_DIR with src, sheet.jpg (whole clip), face.png (one full-size frame) and prints format, darkness, scan lines, cuts, loudness map."""
from runtime_budget import limit_native_threads
RUNTIME=limit_native_threads()
import sys,os,shutil,numpy as np,cv2
from pathlib import Path
from common import *
if RUNTIME["low_memory"]:cv2.setNumThreads(RUNTIME["cpu_threads"])
f,p=sys.argv[1:3]
from policy_gate import validate as require_policy
require_policy(p)
os.makedirs(p,exist_ok=True);dst=f"{p}/src"+os.path.splitext(f)[1].lower()
# One project/attestation is for one exact source video only.
from policy_gate import source_state,sha,bind_source,PolicyError
existing=source_state(p)
if existing and (Path(dst).name!=existing['name'] or sha(f)!=existing['sha256']):
    raise SystemExit('Policy gate: different video detected. Use a new project and fresh policy acknowledgement.')
if os.path.abspath(f)!=os.path.abspath(dst): shutil.copy(f,dst)
bind_source(p)
i=probe(dst);print("FORMAT",i);D=i["dur"]
sh(["ffmpeg","-v","error","-y","-i",dst,"-vf",f"fps=24/{D},scale={300 if i['h']>i['w'] else 420}:-2,tile={8 if i['h']>i['w'] else 6}x{3 if i['h']>i['w'] else 4}","-frames:v","1",f"{p}/sheet.jpg"])
c=cv2.VideoCapture(dst);lum=[];lin=[];best=(-1,None)
for t in np.linspace(.05,.95,14)*D:
    c.set(cv2.CAP_PROP_POS_MSEC,t*1000);ok,x=c.read()
    if not ok: continue
    g=cv2.cvtColor(x,cv2.COLOR_BGR2GRAY).astype(np.float32);h,w=g.shape;k=g[int(h*.05):int(h*.6),int(w*.1):int(w*.9)]
    lum.append(float(k.mean()))
    # scan lines are the same comb everywhere, so test 8 separate columns: a patterned wall only fools some of them
    if k.shape[0]>=256:
        r=k[:256]-cv2.GaussianBlur(k[:256],(0,0),6);R=[abs(np.fft.rfft(b*np.hanning(256)[:,None],axis=0)).mean(1) for b in np.array_split(r,8,axis=1)];lin.append(R)
    e=float(cv2.Laplacian(cv2.GaussianBlur(k,(0,0),2.5),cv2.CV_32F).var())
    if e>best[0]: best=(e,x)
cv2.imwrite(f"{p}/face.png",best[1])
print(f"BRIGHTNESS {np.median(lum):.0f}/255 (under 95 = dark, use --lift .5)")
if lin:
    B=np.mean(lin,0);kk=int(np.argmax(B.mean(0)[20:110]))+20;v=[b[kk]/np.median(b[20:110]) for b in B];hit=sum(x>3.5 for x in v);print("SCANLINES",f"yes, period {256/kk:.2f}px -> prep_footage.py --scan {256/kk:.2f}" if hit>=7 and 256/kk<9 else "no","" if hit>=7 and 256/kk<9 else "(a repeating background pattern was found, not scan lines)" if hit>=7 else "")
print("CUTS",out(f"ffmpeg -i '{dst}' -vf \"select='gt(scene,0.15)',showinfo\" -f null - 2>&1 | grep -o 'pts_time:[0-9.]*' | cut -d: -f2 | tr '\\n' ' '") or "none")
if i["audio"]:
    sh(["ffmpeg","-v","error","-y","-i",dst,"-ac","1","-ar","16000",f"{p}/a.wav"]);import wave;w=wave.open(f"{p}/a.wav");a=np.frombuffer(w.readframes(w.getnframes()),np.int16)/32768.;h=800
    db=np.array([20*np.log10(np.sqrt((a[j:j+h]**2).mean())+1e-6) for j in range(0,len(a)-h,h)]);lo,hi=np.percentile(db,5),np.percentile(db,80);print(f"AUDIO speech {hi:.0f} dB, quietest {lo:.0f} dB ->","CONTINUOUS BED UNDER THE VOICE (music or hum): cuts will be audible, do not trim pauses unless you isolate the voice" if lo>-42 else "clean gaps: pauses can be trimmed")
    print("LOUDNESS -dB, one row per second, 20 values of 50 ms");[print(f"{r:3d}"," ".join(f"{int(-v):2d}" for v in db[r*20:r*20+20])) for r in range(len(db)//20+1)]
print("NOW LOOK AT",f"{p}/sheet.jpg and {p}/face.png. Judge sharpness by eye on the skin and eyes: no number is reliable here.")
