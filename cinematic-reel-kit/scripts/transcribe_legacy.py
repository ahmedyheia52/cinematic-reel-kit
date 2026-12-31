"""STEP 2. Words with their start times.
python3 transcribe.py PROJECT [--lang ar] [--hint "names and terms"]     first draft: word@seconds, a ? marks words the model doubts. Saves words.json
python3 transcribe.py PROJECT --text right.txt      puts YOUR correct wording on the timing. right.txt holds the exact words as spoken, one phrase per line, any repeated take included
python3 transcribe.py PROJECT --srt subs.srt        no speech model: spreads the subtitle words over their own times
python3 transcribe.py PROJECT --file check.wav      listen to the final mix instead of the source"""
import sys,re,json,wave,argparse,difflib,numpy as np
from common import *
a=argparse.ArgumentParser();a.add_argument("p");a.add_argument("--lang",default="ar");a.add_argument("--hint");a.add_argument("--text");a.add_argument("--srt");a.add_argument("--file",default="a.wav");a=a.parse_args();p=a.p
def norm(w):
    w=re.sub(r"[\u064b-\u0652\u0670\u0640]","",w.lower());w=re.sub(r"[^\w]","",w)
    for x,y in(("أ","ا"),("إ","ا"),("آ","ا"),("ة","ه"),("ى","ي"),("ؤ","و"),("ئ","ي")): w=w.replace(x,y)
    return w
def snap(T):
    """Speech models start the first word after a pause too early. Move such times to where the voice really starts, then spread words that land together."""
    w=wave.open(f"{p}/{a.file}");x=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768;h=160;e=np.sqrt(np.convolve(x**2,np.ones(480)/480,"same"))[::h];d=20*np.log10(e+1e-6);lo,hi=np.percentile(d,5),np.percentile(d,80)
    T=[t+.1 for t in T]   # the model marks words slightly early
    if hi-lo<18: return T   # music or hum under the voice: no silence to measure
    on=d>lo+.55*(hi-lo);on=np.convolve(on,np.ones(5),"same")>=3;n=len(on);O=[]
    for t in T:
        i=min(n-1,max(0,int(t*100)))
        k=i
        while k<min(n,i+16) and on[k]: k+=1          # tail of the previous word, then silence = the word has not started yet
        if k<i+16 and not on[k:k+14].any():
            while k<n and not on[k:k+12].all(): k+=1
            t=k/100 if k<n else t
        O.append(t)
    for i in range(len(O)-2,-1,-1): O[i]=min(O[i],O[i+1])
    i=0
    while i<len(O):
        k=i
        while k+1<len(O) and O[k+1]-O[i]<.03: k+=1
        if k>i:
            m=k-i+1;end=O[k+1] if k+1<len(O) else O[i]+.22*m;step=min(.3,(end-O[i])/m)
            for z in range(m): O[i+z]=O[i]+step*z
        i=k+1
    return O
def force(P,t0,good):
    """Forced alignment: the model is given the right words and only has to say when each one is spoken."""
    from faster_whisper import WhisperModel
    from faster_whisper.tokenizer import Tokenizer
    from faster_whisper.audio import pad_or_trim
    m=WhisperModel(WHISPER,device="cpu",compute_type="int8",cpu_threads=os.cpu_count() or 2,local_files_only=True);tok=Tokenizer(m.hf_tokenizer,True,task="transcribe",language=a.lang)
    w=wave.open(f"{p}/{a.file}");x=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768;st=[];c=0;out_=list(t0);ok=[False]*len(t0)
    for l in P: st.append(c);c+=len(l)
    i=0
    while i<len(P):
        k=i+1
        while k<len(P) and t0[st[k]]-t0[st[i]]<20 and sum(len(z)+1 for l in P[i:k+1] for z in l)<260: k+=1
        A=max(0,t0[st[i]]-.4);B=t0[st[k]]+.1 if k<len(P) else len(x)/16000;s=x[int(A*16000):int(min(B,A+29.5)*16000)];ws=[z for l in P[i:k] for z in l]
        f=m.feature_extractor(s);T=tok.encode(" "+" ".join(ws));al=m.find_alignment(tok,[T],m.encode(pad_or_trim(f)),min(f.shape[-1],int(len(s)/160)))[0];o=[]
        for q in al:
            if q["word"].startswith(" ") or not o: o.append([q["word"].strip(),q["start"]+A,q["probability"]])
            else: o[-1][0]+=q["word"]
        o=[z for z in o if z[0]]
        if len(o)==len(ws):
            for n,z in enumerate(o):
                g=st[i]+n;b=t0[g];ok[g]=z[2]>.05
                out_[g]=max(z[1],b) if good[g] and abs(z[1]-b)<1 else z[1]   # after a pause the free pass is right, inside a phrase both agree
        i=k
    return out_,ok
def show(L):
    for l in L: print(" ".join(f"{w}@{t:.2f}"+("?" if q else "") for w,t,q in l))
if a.srt:
    T=lambda s:sum(float(x)*m for x,m in zip(s.replace(",",".").split(":"),(3600,60,1)));L=[]
    for b in re.split(r"\n\s*\n",open(a.srt,encoding="utf-8-sig").read().strip()):
        m=re.search(r"([\d:.,]+)\s*-->\s*([\d:.,]+)",b)
        if m:
            w=re.sub(r"<[^>]+>","",b[m.end():]).split();s,e=T(m[1]),T(m[2]);c=np.cumsum([0]+[len(x)+1 for x in w]);L.append([(x,s+(e-s)*c[i]/c[-1],True) for i,x in enumerate(w)])
    show(L)
    rows=[[w,round(t,3)] for l in L for w,t,_ in l]
    if not rows: raise SystemExit("No valid subtitle words found in SRT")
    json.dump(rows,open(f"{p}/words.json","w"),ensure_ascii=False)
    # Word-level timing is estimated between the supplied subtitle boundaries.
    json.dump(list(range(len(rows))),open(f"{p}/word_review.json","w"))
    raise SystemExit
if a.text and os.path.exists(f"{p}/words.json"): W=json.load(open(f"{p}/words.json"))
else:
    from faster_whisper import WhisperModel
    w=wave.open(f"{p}/{a.file}");x=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768
    m=WhisperModel(WHISPER,device="cpu",compute_type="int8",cpu_threads=os.cpu_count() or 2,local_files_only=True);s,_=m.transcribe(x,language=a.lang,word_timestamps=True,beam_size=5,condition_on_previous_text=False,vad_filter=True,initial_prompt=a.hint)
    L=[[(w.word.strip(),float(w.start),w.probability<.5) for w in q.words] for q in s];W=[[w,round(t,2)] for l in L for w,t,_ in l]
    if not a.text:
        times=snap([t for l in L for _,t,_ in l]);T=iter(times);show([[(w,next(T),q) for w,_,q in l] for l in L])
    if a.file=="a.wav" and not a.text:
        T=times;W=[[w,round(t,3)] for (w,_,q),t in zip((v for l in L for v in l),T)]
        json.dump(W,open(f"{p}/words.json","w"),ensure_ascii=False)
        json.dump([i for i,(_,_,q) in enumerate(v for l in L for v in l) if q],open(f"{p}/word_review.json","w"))
if a.text:
    P=[l.split() for l in open(a.text,encoding="utf-8").read().splitlines() if l.strip()];Z=[w for l in P for w in l];n,m=len(Z),len(W);A=[norm(z) for z in Z];B=[norm(w) for w,_ in W]
    S=np.zeros((n+1,m+1));S[1:,0]=-.35*np.arange(1,n+1);S[0,1:]=-.35*np.arange(1,m+1);K=np.zeros((n+1,m+1),int);K[1:,0]=1;K[0,1:]=2
    for i in range(1,n+1):
        for k in range(1,m+1): r=difflib.SequenceMatcher(None,A[i-1],B[k-1]).ratio();o=(S[i-1,k-1]+2*r-.7,S[i-1,k]-.35,S[i,k-1]-.35);K[i,k]=int(np.argmax(o));S[i,k]=max(o)
    t=[None]*n;good=[False]*n;i,k=n,m
    while i or k:
        c=K[i,k]
        if c==0: i-=1;k-=1;t[i]=W[k][1];good[i]=difflib.SequenceMatcher(None,A[i],B[k]).ratio()>.45
        elif c==1: i-=1
        else: k-=1
    idx=[i for i in range(n) if t[i] is not None]
    for i in range(n):
        if t[i] is None:
            l=max([j for j in idx if j<i],default=None);r=min([j for j in idx if j>i],default=None)
            t[i]=t[l]+(t[r]-t[l])*(i-l)/(r-l) if l is not None and r is not None else (t[l]+.3*(i-l) if l is not None else max(0,t[r]-.3*(r-i)))
    try: t,ok=force(P,t,good);good=[x or y for x,y in zip(good,ok)]
    except Exception as e: print("forced alignment skipped:",str(e)[:120])
    t=snap(t);c=0
    for l in P:   # a first word stranded far before its own phrase was heard in the pause, not spoken there
        if len(l)>1 and t[c+1]-t[c]>1.2: t[c]=t[c+1]-min(.45,.09*len(l[0]));good[c]=False
        c+=len(l)
    c=0;O=[]
    for l in P: O.append([(w,t[c+i],not good[c+i]) for i,w in enumerate(l)]);c+=len(l)
    show(O);print(f"matched {sum(good)}/{n}. A ? here means the time is estimated: check it against the loudness map.")

    if a.file=="a.wav":
        json.dump([[w,round(t,3)] for l in O for w,t,_ in l],open(f"{p}/words.json","w"),ensure_ascii=False)
        json.dump([i for i,(_,_,q) in enumerate(v for l in O for v in l) if q],open(f"{p}/word_review.json","w"))
