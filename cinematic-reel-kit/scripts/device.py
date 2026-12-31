"""STEP 6 (optional): the edit shown on a real photo of a computer.
python3 device.py plate PHOTO SPEC.json OUT_DIR     prepare a photo once. python3 device.py PROJECT still 3 20 [--plate DIR]   python3 device.py PROJECT final OUT.mp4 [--plate DIR]
SPEC.json, all in photo pixels: {"screen":[[x,y] TL,TR,BR,BL], "width":visible photo width, "notch":[polygon] or null, "cover":[[polygon],...] private things to hide, "keep":[[polygon],...] things that stay in true colour, "radius":30, "extendTop":1000,"extendBottom":460,"zoom":[0.735,0.795],"screenY":850,"left":0}
Default plate: assets/laptop (landscape screen 1860x1200)."""
from runtime_budget import limit_native_threads
RUNTIME=limit_native_threads()
import sys,os,subprocess,numpy as np,cv2
from common import *
if RUNTIME["low_memory"]:cv2.setNumThreads(RUNTIME["cpu_threads"])
UW,UH,W,H=1860,1200,1080,1920
def plate(ph,sp,o):
    os.makedirs(o,exist_ok=True);from PIL import Image,ImageOps
    S=json.load(open(sp));P=np.array(ImageOps.exif_transpose(Image.open(ph)).convert("RGB"))[...,::-1].astype(np.float32);CW=min(P.shape[1],S.get("width",P.shape[1]));PH=P.shape[0];P=P[:,:CW];T,B=S.get("extendTop",1000),S.get("extendBottom",460)
    m=np.zeros((PH,CW),np.uint8)
    for q in S.get("cover") or []: cv2.fillPoly(m,[np.int32(q)],255)
    m=cv2.GaussianBlur(m,(0,0),5).astype(np.float32)[...,None]/255;g=P*(1-m)+np.float32([20,28,46])*(1-.5*np.linspace(0,1,PH)[:,None,None])*m;base=g.copy()
    k=np.float32(S.get("tint",[.56,.62,.77]));l=g.mean(2,keepdims=True);g=np.power((l*.35+g*.65)/255,1.35)*k*255
    st=np.zeros((PH,CW),np.uint8)
    for q in S.get("keep") or []: cv2.fillPoly(st,[np.int32(q)],255)
    st=cv2.GaussianBlur(st,(0,0),.8).astype(np.float32)[...,None]/255;g=g*(1-st)+np.clip((base-128)*1.22+124,0,255)*np.float32([.95,.98,1.03])*st
    bl=lambda a,s:cv2.GaussianBlur(a,(0,0),s);up=bl(np.repeat(bl(g[:60],40).mean(0,keepdims=True),T,0),60);f=np.linspace(0,1,T)[:,None,None]**2.2;dk=np.float32([7,8,11]);up=up*f+dk*(1-f)
    dn=bl(np.repeat(bl(g[-70:],30).mean(0,keepdims=True),B,0),25);f=np.linspace(1,0,B)[:,None,None]**1.5;dn=dn*f+dk*(1-f);pl=np.vstack([up,g,dn]);e=T+PH
    z=bl(pl[e-160:e+160],16);w=np.clip((np.arange(320)-60)/100.,0,1)[:,None,None];pl[e-160:e+160]=pl[e-160:e+160]*(1-w)+z*w;z=bl(pl[T-120:T+120],18)[60:180];w=np.exp(-((np.arange(120)-60)/22.)**2)[:,None,None];pl[T-60:T+60]=pl[T-60:T+60]*(1-w)+z*w
    Q=np.float32(S["screen"])+np.float32([0,T]);HM=cv2.getPerspectiveTransform(np.float32([(0,0),(UW,0),(UW,UH),(0,UH)]),Q);sm=np.full((UH,UW),255,np.uint8);r=S.get("radius",30)
    for x in(0,UW): cv2.rectangle(sm,(x-r,0),(x+r,r),0,-1);cv2.circle(sm,(r if x==0 else UW-r,r),r,255,-1)
    mk=cv2.warpPerspective(sm,HM,(CW,PH+T+B),flags=cv2.INTER_AREA)
    if S.get("notch"): cv2.fillPoly(mk,[np.int32(np.float32(S["notch"])+[0,T])],0,cv2.LINE_AA)
    y0=int(Q[2:,1].min());gy=np.clip(1-(np.arange(PH+T+B)-y0)/560.,0,1)*np.clip((np.arange(PH+T+B)-y0)/160.,0,1);R=np.zeros((PH+T+B,CW),np.float32);R[T:T+PH]=np.clip(base.mean(2)/255,0,1);kb=gy[:,None]*R*(1-mk/255.)
    cv2.imwrite(f"{o}/plate.jpg",np.clip(pl,0,255).astype(np.uint8),[1,95]);cv2.imwrite(f"{o}/mask.png",mk);cv2.imwrite(f"{o}/glow.png",(kb*255).astype(np.uint8));json.dump({"quad":Q.tolist(),"zoom":S.get("zoom",[.735,.795]),"screenY":S.get("screenY",850),"left":S.get("left",0)},open(f"{o}/meta.json","w"));print("plate ready",o)
class Comp:
    def __init__(s,d,p,j):
        M=json.load(open(f"{d}/meta.json"));s.M=M;pl=cv2.imread(f"{d}/plate.jpg").astype(np.float32);s.h,s.w=pl.shape[:2];m=cv2.GaussianBlur(cv2.imread(f"{d}/mask.png",0),(0,0),.8).astype(np.float32)[...,None]/255;s.m=m;s.b=pl*(1-m);s.k=cv2.imread(f"{d}/glow.png",0).astype(np.float32)[...,None]/255;s.HM=cv2.getPerspectiveTransform(np.float32([(0,0),(UW,0),(UW,UH),(0,UH)]),np.float32(M["quad"]));s.cy=float(np.mean([q[1] for q in M["quad"]]));s.L=None;s.T=j["auto"]["total"]/j["auto"]["fps"]
        f=f"{p}/logo_dark.png"
        if j["auto"].get("logo") and j.get("logo",True) is not False and j.get("cornerLogo",True):
            q=cv2.imread(f,-1);h=j.get("deviceLogoH",140);s.L=cv2.resize(q,(round(q.shape[1]*h/q.shape[0]),h),interpolation=cv2.INTER_AREA).astype(np.float32);s.right=j.get("logoCorner")=="right"
    def __call__(s,ui,t):
        o=s.b+cv2.warpPerspective(ui,s.HM,(s.w,s.h),flags=cv2.INTER_AREA).astype(np.float32)*s.m;a=cv2.resize(ui[60:1040,1240:1830],(16,16),interpolation=cv2.INTER_AREA).mean((0,1));b=cv2.resize(ui,(8,8),interpolation=cv2.INTER_AREA).mean((0,1));o+=s.k*(a*.5+b*.45);k=min(1,t/s.T);k=k*k*(3-2*k);z0,z1=s.M["zoom"];z=max(z0+(z1-z0)*k,W/s.w)
        x=min(0,max(W-z*s.w,-s.M["left"]*z-6+5*np.sin(t*.6)));y=min(0,max(H-z*s.h,s.M["screenY"]-z*s.cy+5*np.sin(t*.45)));f=cv2.warpAffine(np.clip(o,0,255).astype(np.uint8),np.float32([[z,0,x],[0,z,y]]),(W,H),flags=cv2.INTER_AREA if z<1 else cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
        q=cv2.GaussianBlur(cv2.resize(f,(270,480),interpolation=cv2.INTER_AREA),(0,0),9);f=cv2.addWeighted(f,1,cv2.resize(q,(W,H)),.16,-3)
        if s.L is not None: h,w=s.L.shape[:2];X=W-60-w if s.right else 60;r=f[66:66+h,X:X+w].astype(np.float32);A=s.L[...,3:]/255;f[66:66+h,X:X+w]=(r*(1-A)+s.L[...,:3]*A).astype(np.uint8)
        return f
def main():
    if sys.argv[1]=="plate": return plate(*sys.argv[2:5])
    v=sys.argv[1:];d=f"{KIT}/assets/laptop"
    if "--plate" in v: k=v.index("--plate");d=v[k+1];del v[k:k+2]
    p=os.path.abspath(v[0]);c=v[1];j=load(p);A=j["auto"];F=A["fps"];N=A["total"]
    if c in("still","final"):
        assert os.path.exists(f"{p}/reel.mp4"),"run render.py final first";S=f"{p}/u/src"
        if not os.path.exists(S) or float(open(S).read())!=os.path.getmtime(f"{p}/reel.mp4"):
            import shutil;shutil.rmtree(f"{p}/u",ignore_errors=True);os.makedirs(f"{p}/u/r");os.makedirs(f"{p}/u/s");sh(["ffmpeg","-v","error","-y","-i",f"{p}/reel.mp4",*passthrough(),"-vf","scale=720:-1:flags=lanczos","-q:v","2","-start_number","0",f"{p}/u/r/%d.jpg"])
            sel="+".join(f"between(n,{a},{b-1})" for a,b,_ in A["segs"]);sh(["ffmpeg","-v","error","-y","-i",f"{p}/{j['src']}","-vf",f"fps={A['fpsFrac']},select='{sel}',scale=-2:746",*passthrough(),"-q:v","3","-start_number","0",f"{p}/u/s/%d.jpg"]);import glob;n=len(glob.glob(f"{p}/u/s/*.jpg"))
            for k in range(n,N): shutil.copy(f"{p}/u/s/{n-1}.jpg",f"{p}/u/s/{k}.jpg")
            open(S,"w").write(str(os.path.getmtime(f"{p}/reel.mp4")))
    if c in("still","final") and not (j.get("device") or {}).get("chat"): print("!! device.chat is empty: a third of the laptop screen will be blank. Fill it, see references/device.md")
    if c=="final":
        h=N//2;commands=[[sys.executable,__file__,p,"_part",str(a),str(b),f"{p}/m{k}.mp4","--plate",d] for k,(a,b) in enumerate(((0,h),(h,N)))];
        if RUNTIME["low_memory"]:
            for command in commands:subprocess.run(command,check=True)
        else:
            P=[subprocess.Popen(command) for command in commands];assert all(x.wait()==0 for x in P)
        open(f"{p}/m.txt","w").write("file m0.mp4\nfile m1.mp4\n");sh(["ffmpeg","-v","error","-y","-f","concat","-i",f"{p}/m.txt","-i",f"{p}/mix.wav","-map","0:v","-map","1:a","-c:v","copy","-c:a","aac","-b:a","192k","-shortest","-movflags","+faststart",v[2]]);print("DONE",v[2],"frames",out(["ffprobe","-v","error","-count_packets","-select_streams","v","-show_entries","stream=nb_read_packets","-of","csv=p=0",v[2]]),"expected",N);return
    from playwright.sync_api import sync_playwright
    C=Comp(d,p,j)
    with sync_playwright() as pw:
        br,g=page(pw,serve(p)+"/kit/ui.html",UW,UH);G=lambda n:cv2.imdecode(np.frombuffer(grab(g,n),np.uint8),1)
        if c=="still":
            os.makedirs(f"{p}/st",exist_ok=True);L=[]
            for k,t in enumerate(v[2:]): n=min(N-1,round(float(t)*F));f=f"{p}/st/dev{k}.jpg";cv2.imwrite(f,C(G(n),n/F));L.append(f)
            sheet(L,f"{p}/device.jpg",len(L),560);print("LOOK AT",f"{p}/device.jpg")
        else:
            e=subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s","1080x1920","-framerate",A["fpsFrac"],"-i","-","-vf","scale=out_color_matrix=bt709:out_range=tv,format=yuv420p","-c:v","libx264","-crf","16","-preset","veryfast","-g","30","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709",v[4]],stdin=subprocess.PIPE)
            for n in range(int(v[2]),int(v[3])): e.stdin.write(C(G(n),n/F)[...,::-1].tobytes())
            e.stdin.close();assert e.wait()==0
main()
