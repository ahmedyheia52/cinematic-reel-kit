"""STEP 3. python3 prep_footage.py PROJECT_DIR [options]    Writes q/N.jpg (1080 wide, clean) and, with --cutout, p/N.webp + head.json.
 --scan P        remove scan lines of period P px (from inspect_clip)       --lift 0..1    open up dark footage (0.3 mild, 0.6 strong)
 --bw            clean black and white                                       --denoise 0..1 temporal denoise (old tape 0.8, phone 0.2)
 --caption x,y,w,h  remove light burned-in captions inside this box (source px)   --crop x,y,w,h   use only this part of the source (px)
 --focus X       horizontal centre 0..1 when a landscape source is cropped to 9:16   --cutout   also cut the person out (only for crisp footage)
 --only A:B      process only frames A..B-1 (finish an interrupted run; the rest of the file is still read)
 --fit           keep the source's own framing at 1080 wide instead of cropping it to 9:16 (needed by the page mode)
 --rows A,B      part of the 1080x1920 frame shown inside the card, default 60,1210     --preview    only 6 frames, writes prep.jpg
Never use AI face restoration on real people: it invents features."""
import argparse,os,shutil,numpy as np,cv2
from common import *
a=argparse.ArgumentParser();a.add_argument("p");a.add_argument("--scan",type=float,default=0);a.add_argument("--lift",type=float,default=0);a.add_argument("--bw",action="store_true");a.add_argument("--denoise",type=float,default=.3);a.add_argument("--caption");a.add_argument("--crop");a.add_argument("--focus",type=float,default=.5);a.add_argument("--cutout",action="store_true");a.add_argument("--rows");a.add_argument("--preview",action="store_true");a.add_argument("--fit",action="store_true");a.add_argument("--only",default="");a=a.parse_args()
p=a.p;j=load(p);A=j["auto"];f=f"{p}/{j['src']}";i=probe(f);W,H=i["w"],i["h"]
cx,cy,cw,ch=map(int,a.crop.split(",")) if a.crop else (0,0,W,H)
wide=cw/ch>.62 and not a.fit
if wide and not a.crop: nw=int(ch*9/16)//2*2;cx=int(np.clip(a.focus*W-nw/2,0,W-nw));cw=nw
fw=1080;fh=round(1080*ch/cw/2)*2;d=a.denoise;tone="zscale=t=linear:npl=100,format=gbrpf32le,tonemap=hable:desat=0,zscale=p=bt709:t=bt709:m=bt709:r=tv,format=yuv420p," if i["hdr"] else ""
vf=f"{tone}fps={A['fpsFrac']},"+(f"hqdn3d={2.5*d}:{2*d}:{6*d}:{6*d}," if d>0 else "")+f"crop={cw}:{ch}:{cx}:{cy}"
if a.preview: sel="+".join(f"eq(n,{int(n)})" for n in np.linspace(.08,.92,6)*A["frames"]);vf+=f",select='{sel}'"
v=subprocess.Popen(["ffmpeg","-v","error","-i",f,"-vf",vf,*passthrough(),"-f","rawvideo","-pix_fmt","bgr24","-"],stdout=subprocess.PIPE)
q=f"{p}/{'prev' if a.preview else ('f' if a.fit else 'q')}"
if not a.only: shutil.rmtree(q,ignore_errors=True)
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
    import onnxruntime as ort;from PIL import Image;so=ort.SessionOptions();so.intra_op_num_threads=os.cpu_count() or 2;sess=ort.InferenceSession(f"{MODELS}/person.onnx",so,providers=["CPUExecutionProvider"]);rec=[np.zeros((1,1,1,1),np.float32)]*4;hd=[];shutil.rmtree(f"{p}/p",ignore_errors=True);os.makedirs(f"{p}/p")
n=0
LO,HI=(map(int,a.only.split(":")) if a.only else (0,10**9))
while True:
    b=v.stdout.read(cw*ch*3)
    if len(b)<cw*ch*3: break
    if not (LO<=n<HI):
        n+=1
        if sess: hd.append(hd[-1] if hd else (540.,500.))
        continue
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
    if a.fit: cv2.imwrite(f"{q}/{n}.jpg",g,[1,93])   # the source's own size, nothing added
    else:
        F=np.zeros((1920,1080,3),np.uint8);h=min(1920,fh);F[:h]=g[:h]
        if fh<1920: F[h:]=(cv2.GaussianBlur(g[-40:],(0,0),25).mean((0,1))*.4).astype(np.uint8)
        cv2.imwrite(f"{q}/{n}.jpg",F,[1,93])
    if sess:
        mw=720;mh=round(720*ch/cw/16)*16;z=cv2.cvtColor(cv2.resize(raw,(mw,mh)),cv2.COLOR_BGR2RGB).transpose(2,0,1)[None].astype(np.float32)/255;_,al,*rec=sess.run(None,{"src":z,"r1i":rec[0],"r2i":rec[1],"r3i":rec[2],"r4i":rec[3],"downsample_ratio":np.array([.4],np.float32)})
        al=cv2.resize((al[0,0]*255).clip(0,255).astype(np.uint8),(fw,fh),interpolation=cv2.INTER_CUBIC);al=np.clip((al.astype(np.float32)-18)*255/222,0,255).astype(np.uint8);k,lab,st,_=cv2.connectedComponentsWithStats((al>100).astype(np.uint8))
        if k>1: al=al*cv2.dilate((lab==1+np.argmax(st[1:,4])).astype(np.uint8),np.ones((15,15),np.uint8))
        R=np.zeros((1920,1080),np.uint8);R[:h]=al[:h];rows=np.where((R>128).sum(1)>40)[0]
        if len(rows): t=rows[0];xs=np.where((R[t:t+130]>128).any(0))[0];hd.append((float(xs.mean()),float(t)))
        else: hd.append(hd[-1] if hd else (540.,500.))
        Y3=cv2.cvtColor(F,cv2.COLOR_BGR2GRAY) if j.get("cutoutBW",True) else None;Image.fromarray(np.dstack([Y3]*3+[R]) if Y3 is not None else np.dstack([F[...,::-1],R]),"RGBA").save(f"{p}/p/{n}.webp",quality=88,method=0)
    n+=1
if a.preview: sheet([f"{q}/{k}.jpg" for k in range(n)],f"{p}/prep.jpg",6,420);print("LOOK AT",f"{p}/prep.jpg");raise SystemExit
if sess:
    k=np.hanning(31);k/=k.sum();h=np.array(hd);h=np.stack([np.convolve(np.pad(h[:,z],15,"edge"),k,"valid") for z in(0,1)],1);json.dump(h.round(1).tolist(),open(f"{p}/head.json","w"));import glob;V=sorted(glob.glob(f"{p}/p/*.webp"),key=lambda z:int(os.path.basename(z)[:-5]));sheet([V[int(z)] for z in np.linspace(.03,.97,16)*(len(V)-1)],f"{p}/cutout.jpg",8,240);print("LOOK AT",f"{p}/cutout.jpg")
if a.fit: j["frameset"]="f"
r=list(map(int,a.rows.split(","))) if a.rows else [60 if fh>=1210 else 0,min(1210,fh)];A["frames"]=n;A["card"]=[0,r[0],1080,r[1]-r[0]];save(p,j);print("frames",n,"card rows",r)
