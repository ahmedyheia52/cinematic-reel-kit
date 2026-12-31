"""Audio. python3 voice.py PROJECT_DIR [--isolate] [--sfx] [--music]
Builds mix.wav from the edit list. --isolate removes background music (keeps voice only). --sfx adds whooshes and pops. --music adds a soft synthetic bed (never for religious or solemn clips)."""
from runtime_budget import limit_native_threads
RUNTIME=limit_native_threads()
import sys,wave,os,numpy as np
from common import *
p=sys.argv[1];O=sys.argv[2:];j=load(p);v3=j.get("editing",{}).get("version",0)>=3;A=j["auto"];F=A["fps"];SR=48000;f=f"{p}/{j['src']}"
def rd(n):
    w=wave.open(n);return np.frombuffer(w.readframes(w.getnframes()),np.int16).reshape(-1,w.getnchannels()).astype(np.float32).T/32768
def wr(n,a,r):
    w=wave.open(n,"wb");w.setnchannels(a.shape[0]);w.setsampwidth(2);w.setframerate(r);w.writeframes((np.clip(a.T,-1,1)*32767).astype(np.int16).tobytes());w.close()
V=f"{p}/voice_full.wav"
if "--isolate" in O:
    import sherpa_onnx as s
    sh(["ffmpeg","-v","error","-y","-i",f,"-ar",str(SR),"-ac","1",f"{p}/s48.wav"]);x=rd(f"{p}/s48.wav")[0];S=s.OfflineSpeechDenoiser(s.OfflineSpeechDenoiserConfig(model=s.OfflineSpeechDenoiserModelConfig(num_threads=RUNTIME["cpu_threads"],dpdfnet=s.OfflineSpeechDenoiserDpdfNetModelConfig(model=f"{MODELS}/voice.onnx"))));n=len(x);C=40*SR;P=2*SR;acc=np.zeros(n,np.float32);W=np.zeros(n,np.float32)
    for a in range(0,n,C):   # in chunks, so long clips do not run out of memory
        u,b=max(0,a-P),min(n,a+C+P);d=np.array(S.run(np.ascontiguousarray(x[u:b]),SR).samples,np.float32);d=np.pad(d,(0,max(0,b-u-len(d))))[:b-u];w=np.ones(b-u,np.float32);r=SR
        if u>0: w[:r]=0;w[r:2*r]=np.linspace(0,1,r)
        if b<n: w[-r:]=0;w[-2*r:-r]=np.linspace(1,0,r)
        acc[u:b]+=d*w;W[u:b]+=w
    acc/=np.maximum(W,1e-3);wr(f"{p}/iso.wav",acc[None],SR);sh(["ffmpeg","-v","error","-y","-i",f"{p}/iso.wav","-af","highpass=f=70,agate=threshold=0.016:ratio=2.5:range=0.12:attack=8:release=220:knee=4","-ac","1","-ar",str(SR),V])
else: sh(["ffmpeg","-v","error","-y","-i",f,"-af","highpass=f=70","-ac","1","-ar",str(SR),V])
x=rd(V)[0];N=int(A["total"]/F*SR);v=np.zeros(N,np.float32)
for i,(a,b,o) in enumerate(A["segs"]):
    s=x[int(a/F*SR):int(b/F*SR)].copy();k=int(.012*SR);e=int(.03*SR)
    if len(A["segs"])>1:
        k=min(k,len(s));e=min(e,len(s));s[:k]*=np.linspace(0,1,k);s[-e:]*=np.linspace(1,0,e)
    q=int(o/F*SR);s=s[:N-q];v[q:q+len(s)]+=s
if not (abs(v)>.02).any(): sys.exit("this clip has no audible speech in the kept parts")
v=v/np.sqrt((v[abs(v)>.02]**2).mean()+1e-9)*.16;mix=np.stack([v,v]);t=np.arange(N)/SR;out_=lambda z:next(((o+max(0,z*F-a))/F for a,b,o in A["segs"] if z*F<b),A["speech"]/F);rng=np.random.default_rng(3)
if "--sfx" in O or "--music" in O:
    from scipy.signal import butter,sosfilt
    bp=lambda y,a,b:sosfilt(butter(2,[a,b],"band",fs=SR,output="sos"),y);lp=lambda y,a:sosfilt(butter(2,a,"low",fs=SR,output="sos"),y)
    def add(y,z,g,pan=0):
        i=max(0,int(z*SR));y=y[:N-i];mix[0,i:i+len(y)]+=y*g*(1-max(0,pan));mix[1,i:i+len(y)]+=y*g*(1+min(0,pan))
if "--sfx" in O:
    m=int(.46*SR);z=np.linspace(0,1,m);y=rng.standard_normal(m);w=(bp(y,300,1400)*(1-z)+bp(y,900,5200)*z)*np.sin(np.pi*z**.8)**2.2;w/=abs(w).max();z=np.arange(int(.09*SR))/SR;pop=np.sin(2*np.pi*(520*z+468*(1-np.exp(-z*60))/60))*np.exp(-z*46);z=np.arange(int(1.1*SR))/SR;hit=np.sin(2*np.pi*(46*z+90*(1-np.exp(-z*22))/22))*np.exp(-z*4.5)
    for i,s in enumerate(j["scenes"]):
        if i and not v3: add(w,out_(s["at"])-.2,.09,.3 if i%2 else -.3)
        for c in s.get("cues",[]) if not v3 else []: add(pop,out_(c),.09)
        for c in s.get("hits",[]): add(hit,out_(c),.4)
if "--music" in O:
    B=60/104;m=np.zeros(N);ch=[[57,64,69,72],[53,60,65,69],[48,55,64,67],[55,62,67,71]];hz=lambda n:440*2**((n-69)/12)
    for b in range(int(N/SR/B)+1):
        c=ch[(b//8)%4]
        for h in range(2):
            i=int((b+h*.5)*B*SR);l=min(N-i,int(.42*SR))
            if l>0: q=np.arange(l)/SR;g=hz(c[(b*2+h)%4]+12);m[i:i+l]+=.22*np.sin(2*np.pi*g*q)*np.exp(-q*9)
        i=int(b*B*SR);l=min(N-i,int(8*B*SR))
        if b%8==0 and l>9: q=np.arange(l)/SR;e=np.minimum(1,q/.5)*np.minimum(1,(q[-1]-q)/.4);m[i:i+l]+=e*sum(.05*np.sin(2*np.pi*hz(n)*q) for n in c)+.14*e*np.sin(2*np.pi*hz(c[0]-12)*q)
    e=np.clip(lp(abs(v),6)/(np.percentile(abs(v),90)+1e-6),0,1);mix+=lp(m,5000)*.15*(1-.5*e)*np.minimum(1,t/.3)
if not v3: mix*=np.clip((N/SR-t)/.5,0,1)
# V3 keeps the final spoken word at full level. No automatic end fade on dialogue.
mix=mix/max(abs(mix).max(),1e-6)*.9;wr(f"{p}/mix0.wav",mix.astype(np.float32),SR);sh(["ffmpeg","-v","error","-y","-i",f"{p}/mix0.wav","-af","loudnorm=I=-14.5:TP=-2:LRA=11,alimiter=limit=0.76:level=false","-ar",str(SR),f"{p}/mix.wav"])
k=max(1,N//240);a=abs(v);json.dump([round(float(a[i*k:i*k+k].max()/a.max()),3) for i in range(240)],open(f"{p}/wave.json","w"));sh(["ffmpeg","-v","error","-y","-i",f"{p}/mix.wav","-ac","1","-ar","16000",f"{p}/check.wav"]);print("mix.wav ready. Check the words: python3 transcribe.py",p,"--file check.wav")
