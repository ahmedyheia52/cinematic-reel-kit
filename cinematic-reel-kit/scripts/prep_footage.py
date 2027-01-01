"""STEP 3. python3 prep_footage.py PROJECT_DIR [options]    Writes q/N.jpg (1080 wide, clean) and, with --cutout, p/N.webp + head.json.
 --scan P        remove scan lines of period P px (from inspect_clip)       --lift 0..1    open up dark footage (0.3 mild, 0.6 strong)
 --bw            clean black and white                                       --denoise 0..1 temporal denoise (old tape 0.8, phone 0.2)
 --caption x,y,w,h  remove light burned-in captions inside this box (source px)   --crop x,y,w,h   use only this part of the source (px)
 --focus X       horizontal centre 0..1 when a landscape source is cropped to 9:16   --cutout   also cut the person out (only for crisp footage)
 --color    keep the cut-out in colour (editorial_portrait needs this)
 --clean    solid mask with a smooth edge: drop thin spurs, fill pinholes, keep the mic/arm
            components next to the person, then feather the boundary 2-3 px
 --rows A,B      part of the 1080x1920 frame shown inside the card, default 60,1210     --preview    only 6 frames, writes prep.jpg
Never use AI face restoration on real people: it invents features."""
from runtime_budget import limit_native_threads
RUNTIME=limit_native_threads()
import argparse,os,shutil,numpy as np,cv2
from common import *
if RUNTIME["low_memory"]:cv2.setNumThreads(RUNTIME["cpu_threads"])
a=argparse.ArgumentParser();a.add_argument("p");a.add_argument("--scan",type=float,default=0);a.add_argument("--lift",type=float,default=0);a.add_argument("--bw",action="store_true");a.add_argument("--denoise",type=float,default=.3);a.add_argument("--caption");a.add_argument("--crop");a.add_argument("--focus",type=float,default=.5);a.add_argument("--cutout",action="store_true");a.add_argument("--color",action="store_true");a.add_argument("--clean",action="store_true");a.add_argument("--rows");a.add_argument("--preview",action="store_true");a=a.parse_args()
p=a.p;j=load(p);A=j["auto"];f=f"{p}/{j['src']}";i=probe(f);W,H=i["w"],i["h"]
cx,cy,cw,ch=map(int,a.crop.split(",")) if a.crop else (0,0,W,H)
wide=cw/ch>.62
if wide and not a.crop: nw=int(ch*9/16)//2*2;cx=int(np.clip(a.focus*W-nw/2,0,W-nw));cw=nw
fw=1080;fh=round(1080*ch/cw/2)*2;d=a.denoise;tone="zscale=t=linear:npl=100,format=gbrpf32le,tonemap=hable:desat=0,zscale=p=bt709:t=bt709:m=bt709:r=tv,format=yuv420p," if i["hdr"] else ""
vf=f"{tone}fps={A['fpsFrac']},"+(f"hqdn3d={2.5*d}:{2*d}:{6*d}:{6*d}," if d>0 else "")+f"crop={cw}:{ch}:{cx}:{cy}"
if a.preview: sel="+".join(f"eq(n,{int(n)})" for n in np.linspace(.08,.92,6)*A["frames"]);vf+=f",select='{sel}'"
RESUME=bool(a.cutout and not a.preview and os.environ.get("REELKIT_CUTOUT_RESUME")=="1")
start=0
if RESUME and os.path.isdir(f"{p}/p"):
    import glob as _glob
    done={int(os.path.basename(z)[:-5]) for z in _glob.glob(f"{p}/p/*.webp") if os.path.basename(z)[:-5].isdigit()}
    while start in done: start+=1
_fps=float(A.get("fps") or 30)
seek=["-ss",f"{start/_fps:.6f}"] if start else []
v=subprocess.Popen(bounded_cmd(["ffmpeg","-v","error",*seek,"-i",f,"-vf",vf,*passthrough(),"-f","rawvideo","-pix_fmt","bgr24","-"]),stdout=subprocess.PIPE)
q=f"{p}/{'prev' if a.preview else 'q'}"
if not RESUME:shutil.rmtree(q,ignore_errors=True)
os.makedirs(q,exist_ok=True)
if a.scan:
    P=64;L=ch+2*P;fr=np.fft.rfftfreq(L);no=np.ones_like(fr)
    for h in(1,2,3):
        if h/a.scan<.5: no*=1-.97*np.exp(-((fr-h/a.scan)/.012)**2)
    no=no[:,None].astype(np.float32)
x=np.arange(256)/255.;l=a.lift;lut=np.clip(np.interp(x,[0,.06,.18,.35,.55,.75,1],[0,.05+.03*l,.16+.2*l,.36+.26*l,.58+.2*l,.78+.13*l,.99]),0,1)*255;K=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(27,27));cl=cv2.createCLAHE(1.25,(6,10))
if a.caption: qx,qy,qw,qh=map(int,a.caption.split(","));qx-=cx;qy-=cy
sess=None
if a.cutout and not a.preview:
    import onnxruntime as ort;from PIL import Image;so=ort.SessionOptions();so.intra_op_num_threads=RUNTIME["cpu_threads"];so.inter_op_num_threads=1;sess=ort.InferenceSession(f"{MODELS}/person.onnx",so,providers=["CPUExecutionProvider"]);rec=[np.zeros((1,1,1,1),np.float32)]*4;hd=[]
    if RESUME:
        os.makedirs(f"{p}/p",exist_ok=True)
        if os.path.isfile(f"{p}/head.json"):
            hd=[[float(q[0]),float(q[1])] for q in json.load(open(f"{p}/head.json"))]
    else:
        shutil.rmtree(f"{p}/p",ignore_errors=True);os.makedirs(f"{p}/p")
n=start
while True:
    b=v.stdout.read(cw*ch*3)
    if len(b)<cw*ch*3: break
    if not a.preview and not any(s0-A['fps']<=n<=s1+A['fps']*1.5 for s0,s1,_ in A['segs']):   # only what the edit uses
        n+=1
        if sess: hd.append(hd[-1] if hd else (540.,500.))
        continue
    g=np.frombuffer(b,np.uint8).reshape(ch,cw,3).copy();raw=g
    if a.scan:
        o=np.empty(g.shape,np.float32)
        for k in range(3): o[...,k]=np.fft.irfft(np.fft.rfft(np.pad(g[...,k].astype(np.float32),((P,P),(0,0)),mode="reflect"),axis=0)*no,n=L,axis=0)[P:-P]
        g=np.clip(o,0,255).astype(np.uint8)
    if a.caption:
        r=g[qy:qy+qh,qx:qx+qw];t=cv2.morphologyEx(cv2.cvtColor(r,cv2.COLOR_BGR2GRAY),cv2.MORPH_TOPHAT,K);m=(t>13).astype(np.uint8);k,lab,st,_=cv2.connectedComponentsWithStats(m);m=np.isin(lab,[z for z in range(1,k) if st[z,4]>12]).astype(np.uint8);m=cv2.dilate(m,np.ones((21,13),np.uint8))
        if m.sum()>1500: s=cv2.inpaint(r,m,5,cv2.INPAINT_NS);bl=cv2.GaussianBlur(s,(0,0),4);w=cv2.GaussianBlur(m.astype(np.float32),(0,0),2)[...,None];g[qy:qy+qh,qx:qx+qw]=(s*(1-w)+bl*w).astype(np.uint8)
    y=cv2.cvtColor(g,cv2.COLOR_BGR2YCrCb).astype(np.float32);Y=y[...,0].astype(np.uint8);Y2=cv2.LUT(cv2.addWeighted(cl.apply(Y),.4,Y,.6,0),lut.astype(np.uint8)).astype(np.float32);gain=np.clip(Y2/(y[...,0]+6),0,3.2)
    if a.bw: g=cv2.merge([Y2*.985,Y2,np.minimum(255,Y2*1.012)]).astype(np.uint8)
    else:
        sat=.95-.2*l;hi=np.clip((Y2-150)/90,0,1)*l*.5
        for k in(1,2): y[...,k]=128+(y[...,k]-128)*np.clip(gain,.7,1.8)*(sat-hi)
        y[...,0]=Y2;g=cv2.cvtColor(np.clip(y,0,255).astype(np.uint8),cv2.COLOR_YCrCb2BGR)
    g=cv2.resize(g,(fw,fh),interpolation=cv2.INTER_LANCZOS4 if fw>cw else cv2.INTER_AREA);s=cv2.GaussianBlur(g,(0,0),2.4);g=cv2.addWeighted(g,1.5,s,-.5,0)
    F=np.zeros((1920,1080,3),np.uint8);h=min(1920,fh);F[:h]=g[:h]
    if fh<1920: F[h:]=(cv2.GaussianBlur(g[-40:],(0,0),25).mean((0,1))*.4).astype(np.uint8)
    cv2.imwrite(f"{q}/{n}.jpg",F,[1,93])
    if sess:
        # --clean asks the matting model for a sharper mask: same aspect, more pixels,
        # both sides multiples of 16 so the encoder's stride-16 stages stay exact.
        mw=1088 if (a.clean or j.get("cutoutClean")) else 720;mh=max(16,round(mw*ch/cw/16)*16);z=cv2.cvtColor(cv2.resize(raw,(mw,mh)),cv2.COLOR_BGR2RGB).transpose(2,0,1)[None].astype(np.float32)/255;_,al,*rec=sess.run(None,{"src":z,"r1i":rec[0],"r2i":rec[1],"r3i":rec[2],"r4i":rec[3],"downsample_ratio":np.array([.4],np.float32)})
        al=cv2.resize((al[0,0]*255).clip(0,255).astype(np.uint8),(fw,fh),interpolation=cv2.INTER_CUBIC)
        al=np.clip((al.astype(np.float32)-18)*255/222,0,255).astype(np.uint8)
        if a.clean or j.get("cutoutClean"):
            # One solid silhouette with a soft boundary: no half-transparent
            # ghosts, no ragged edge, and the mic/arm kept with the person.
            b=(al>100).astype(np.uint8);k,lab,st,_=cv2.connectedComponentsWithStats(b)
            if k>1:
                x0,y0,w0,h0=st[1+int(st[1:,4].argmax())][:4];pad=int(.12*max(w0,h0));keep=np.zeros_like(b)
                for z in range(1,k):
                    bx,by,bw,bh,ar=st[z]   # never shadow the frame height `h`
                    near=not(bx>x0+w0+pad or bx+bw<x0-pad or by>y0+h0+pad or by+bh<y0-pad)
                    if ar>=max(200,.003*b.size) and near: keep[lab==z]=1
                b=keep
            b=cv2.morphologyEx(b,cv2.MORPH_CLOSE,np.ones((15,15),np.uint8))   # fill notches inside the body
            b=cv2.morphologyEx(b,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
            try:
                from scipy.ndimage import binary_fill_holes
                b=binary_fill_holes(b).astype(np.uint8)
            except Exception:
                pass
            b=cv2.erode(b,np.ones((7,7),np.uint8))   # drop the background fringe the model keeps
            soft=cv2.GaussianBlur(b.astype(np.float32)*255,(0,0),2.0)
            clean=np.clip((soft-46)*255/150,0,255).astype(np.uint8)
            # The source frame's own border is not a body outline: where the
            # person runs off the edge of the video, fade the mask out instead
            # of publishing a dead-straight line.
            clean=(clean*cutout_edge_ramp(fh,fw)).astype(np.uint8)
            # A mask that lost the person is never published as a clean mask.
            al=clean if (clean>128).mean()>=.02 else np.clip((al.astype(np.float32)-18)*255/222,0,255).astype(np.uint8)
        else:
            k,lab,st,_=cv2.connectedComponentsWithStats((al>100).astype(np.uint8))
            if k>1: al=al*cv2.dilate((lab==1+np.argmax(st[1:,4])).astype(np.uint8),np.ones((15,15),np.uint8))
        R=np.zeros((1920,1080),np.uint8);R[:h]=al[:h];rows=np.where((R>128).sum(1)>40)[0]
        if len(rows): t=rows[0];xs=np.where((R[t:t+130]>128).any(0))[0];hd.append((float(xs.mean()),float(t)))
        else: hd.append(hd[-1] if hd else (540.,500.))
        try:json.dump([[float(q[0]),float(q[1])] for q in hd],open(f"{p}/head.json","w"))
        except Exception:pass
        Y3=cv2.cvtColor(F,cv2.COLOR_BGR2GRAY) if (j.get("cutoutBW",True) and not a.color and not j.get("cutoutColor")) else None;Image.fromarray(np.dstack([Y3]*3+[R]) if Y3 is not None else np.dstack([F[...,::-1],R]),"RGBA").save(f"{p}/p/{n}.webp",quality=88,method=0)
    n+=1
v.stdout.close()
if v.wait()!=0:raise RuntimeError("Footage decode failed; do not use partial frames")
if a.preview: sheet([f"{q}/{k}.jpg" for k in range(n)],f"{p}/prep.jpg",6,420);print("LOOK AT",f"{p}/prep.jpg");raise SystemExit
if sess:
    json.dump({"color":not (j.get("cutoutBW",True) and not a.color and not j.get("cutoutColor")),"clean":bool(a.clean or j.get("cutoutClean"))},open(f"{p}/cutout-meta.json","w"))
    k=np.hanning(31);k/=k.sum();h=np.array(hd);h=np.stack([np.convolve(np.pad(h[:,z],15,"edge"),k,"valid") for z in(0,1)],1);json.dump(h.round(1).tolist(),open(f"{p}/head.json","w"));import glob;V=sorted(glob.glob(f"{p}/p/*.webp"),key=lambda z:int(os.path.basename(z)[:-5]));sheet([V[int(z)] for z in np.linspace(.03,.97,16)*(len(V)-1)],f"{p}/cutout.jpg",8,240);print("LOOK AT",f"{p}/cutout.jpg")
r=list(map(int,a.rows.split(","))) if a.rows else [60 if fh>=1210 else 0,min(1210,fh)];A["frames"]=n;A["card"]=[0,r[0],1080,r[1]-r[0]];save(p,j);print("frames",n,"card rows",r)
