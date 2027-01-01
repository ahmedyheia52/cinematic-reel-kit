"""The user's identity. python3 brand.py PROJECT_DIR [--logo FILE] [--colors "#0B5ED7,#F2A900"] [--font FILE] [--handle "@name"] [--cta "short line"]
     [--corner left|right] [--chip] [--keep-inside] [--calm] [--no-endcard]
   python3 brand.py PROJECT_DIR --export kit.zip     one file the user keeps, so they are never asked again
   python3 brand.py PROJECT_DIR --use kit.zip        load it in another project
Run after `project.py init`. Turns any logo and colours into a palette that stays readable, then draws brand.jpg: LOOK at it.
--chip: show the logo untouched on a small plate (brands that forbid recolouring, photo logos). --keep-inside: do not cut holes inside a badge logo."""
from runtime_budget import limit_native_threads
RUNTIME=limit_native_threads()
import sys,os,glob,shutil,zipfile,argparse,re,numpy as np,cv2
from common import *
if RUNTIME["low_memory"]:cv2.setNumThreads(RUNTIME["cpu_threads"])
a=argparse.ArgumentParser();a.add_argument("p");[a.add_argument("--"+k) for k in("logo","colors","font","handle","cta","corner","export","use")];[a.add_argument("--"+k,action="store_true") for k in("chip","keep-inside","calm","no-endcard")];a=a.parse_args();p=a.p
# ---- colour maths (OKLCH) ----
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);gam=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,0)**(1/2.4)-.055)
M1=np.array([[.4122214708,.5363325363,.0514459929],[.2119034982,.6806995451,.1073969566],[.0883024619,.2817188376,.6299787005]]);M2=np.array([[.2104542553,.793617785,-.0040720468],[1.9779984951,-2.428592205,.4505937099],[.0259040371,.7827717662,-.8086757660]])
rgb=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)])/255.
def lch(h): L,A,B=M2@np.cbrt(M1@lin(rgb(h)));return L,float(np.hypot(A,B)),float(np.arctan2(B,A))
def hexa(L,c,h):
    for _ in range(40):   # keep hue and lightness, drop chroma until the colour exists on screens
        r=np.linalg.inv(M1)@(np.linalg.inv(M2)@np.array([L,c*np.cos(h),c*np.sin(h)]))**3
        if r.min()>-.002 and r.max()<1.002: break
        c*=.94
    return "#%02X%02X%02X"%tuple(int(round(v*255)) for v in gam(np.clip(r,0,1)))
Y=lambda h:float(lin(rgb(h))@[.2126,.7152,.0722]);con=lambda x,y:(max(Y(x),Y(y))+.05)/(min(Y(x),Y(y))+.05)
def norm(s):
    s=s.strip().lstrip("#");s="".join(c*2 for c in s) if len(s)==3 else s;assert re.fullmatch("[0-9a-fA-F]{6}",s),f"not a hex colour: {s}";return "#"+s.upper()
def palette(C):
    chrom=[c for c in C if lch(c)[1]>.045 and .16<lch(c)[0]<.97];m=chrom[0] if chrom else None
    if not m: return dict(accent="#2E2E2E",accentText="#2E2E2E",light="#F1F1EE",color="#3A3A3A",dark="#0A0A0A",cream="#F2F1ED",ink="#0A0A0A",onColor="#CFCFC8")
    L,c,h=lch(m);D=dict(accent=m,cream=hexa(.952,.012,h),ink=hexa(.145,.012,h));dk=[x for x in C if lch(x)[0]<.3];D["dark"]=hexa(min(.17,lch(dk[0])[0]),min(.05,lch(dk[0])[1]),lch(dk[0])[2]) if dk else hexa(.135,min(.022,c*.2),h)
    t=L
    while con(hexa(t,c,h),D["cream"])<3.3 and t>.2: t-=.01
    D["accentText"]=m if t==L else hexa(t,c,h);t=max(L,.6)
    while con(hexa(t,c,h),D["dark"])<7.5 and t<.95: t+=.01
    D["light"]=hexa(t,c,h);t=L;bright=Y(m)>.4   # a bright brand colour keeps its true shade and carries dark words
    while not bright and Y(hexa(t,c,h))+.05>.27 and t>.1: t-=.005
    while Y(hexa(t,c,h))+.05<.13 and t<.9: t+=.005
    D["color"]=m if bright else hexa(t,c,h);D["colorText"]=D["ink"] if bright else "#FFFFFF";s=[x for x in chrom[1:] if abs(np.angle(np.exp(1j*(lch(x)[2]-h))))>.45]
    if s: D["second"]=s[0]
    if s and con(s[0],D["color"])>=3: D["onColor"]=s[0]
    elif bright:
        while con(hexa(t,c,h),D["color"])<4.2 and t>.12: t-=.01
        D["onColor"]=hexa(t,c,h)
    elif con(D["ink"],D["color"])>=3.6: D["onColor"]=D["ink"]
    else:
        t=.7
        while con(hexa(t,c*.8,h),D["color"])<3.6 and t<.96: t+=.01
        D["onColor"]=hexa(t,c*.8,h)
    return D
# ---- logo ----
def read(f):
    if f.lower().endswith(".svg"):
        from playwright.sync_api import sync_playwright
        s=base64.b64encode(open(f,"rb").read()).decode()
        with sync_playwright() as pw: b=launch(pw);g=b.new_page(viewport=dict(width=1400,height=1400),java_script_enabled=False);g.set_content(f'<style>html,body{{margin:0;background:transparent}}</style><img style="width:1400px;height:1400px;object-fit:contain" src="data:image/svg+xml;base64,{s}">');g.wait_for_timeout(300);z=g.screenshot(omit_background=True);b.close()
        return cv2.imdecode(np.frombuffer(z,np.uint8),-1)
    from PIL import Image,ImageOps
    return cv2.cvtColor(np.array(ImageOps.exif_transpose(Image.open(f)).convert("RGBA")),cv2.COLOR_RGBA2BGRA)
def cut(im):
    """-> colour, alpha, is_photo"""
    if (im[...,3]<128).mean()>.02: return im[...,:3].astype(np.float32),im[...,3].astype(np.float32)/255,False
    im=im[...,:3];k=max(1,round(1400/im.shape[1]));im=cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC) if k>1 else im;im=cv2.bilateralFilter(im,7,25,5);h,w=im.shape[:2];e=max(3,min(h,w)//50);B=np.concatenate([im[:e].reshape(-1,3),im[-e:].reshape(-1,3),im[:,:e].reshape(-1,3),im[:,-e:].reshape(-1,3)]).astype(np.float32);bg=np.median(B,0)
    if (abs(B-bg).max(1)>26).mean()>.12: return im.astype(np.float32),np.ones((h,w),np.float32),True
    f=im.astype(np.float32);d=abs(f-bg).max(2);al=np.clip((d-26)/60,0,1)   # ignores faint watermarks and JPEG dirt
    if a.keep_inside:
        m=np.zeros((h+2,w+2),np.uint8);n=(d>40).astype(np.uint8)*255
        for q in((0,0),(w-1,0),(0,h-1),(w-1,h-1)):
            if n[q[1],q[0]]==0: cv2.floodFill(n,m,q,128)
        al=np.where(n==128,al,1).astype(np.float32)
    return np.clip((f-(1-al[...,None])*bg)/np.maximum(al[...,None],.05),0,255),al,False
def contrast(f,hx): l=lin(f[...,::-1]/255.)@np.array([.2126,.7152,.0722]);y=Y(hx);return (np.maximum(l,y)+.05)/(np.minimum(l,y)+.05)
def dominant(f,al):
    q=f[al>.8];q=q[::max(1,len(q)//20000)];q=np.float32(q);s=q.max(1)-q.min(1);n=[]
    for w in(q[s>45],q[s<=45]):
        if len(w)<.03*len(q): continue
        K=min(4,len(w));_,l,c=cv2.kmeans(w,K,None,(3,30,.5),3,cv2.KMEANS_PP_CENTERS);o=np.bincount(l.ravel(),minlength=K)
        n+=[("#%02X%02X%02X"%tuple(int(round(v)) for v in c[i][::-1]),o[i]/len(q)) for i in np.argsort(-o) if o[i]>.04*len(q)]
    return n
def logo(im,D):
    f,al,photo=cut(im);y,x=np.where(al>.5);assert len(y)>50,"no logo found in this image: ask for a clearer file";m=4;b=(slice(max(0,y.min()-m),y.max()+m+1),slice(max(0,x.min()-m),x.max()+m+1));f,al=f[b],al[b];note=[]
    sat=f.max(2)-f.min(2);lum=f.mean(2);S=al>.6;neu=sat<42;drk=(S&neu&(lum<115)).sum()/S.sum();wht=(S&neu&(lum>205)).sum()/S.sum();chip=a.chip or photo
    if not chip and drk>.08 and wht>.08: chip=True;note.append("black and white parts together: shown untouched on a plate")
    if photo: note.append("the background is a picture: shown as a small rounded plate. A transparent PNG or SVG would look better")
    if chip:
        h,w=f.shape[:2];pd=0 if photo else round(.14*min(h,w));pl=(255,255,255) if photo or contrast(f[S],"#FFFFFF").mean()>2 else rgb(D["ink"])[::-1]*255;c=np.zeros((h+2*pd,w+2*pd,3),np.float32)+np.float32(pl);c[pd:pd+h,pd:pd+w]=c[pd:pd+h,pd:pd+w]*(1-al[...,None])+f*al[...,None];H,W=c.shape[:2];r=round(.16*min(H,W));k=np.zeros((H,W),np.uint8);cv2.rectangle(k,(r,0),(W-r-1,H-1),255,-1);cv2.rectangle(k,(0,r),(W-1,H-r-1),255,-1)
        for q in((r,r),(W-r-1,r),(r,H-r-1),(W-r-1,H-r-1)): cv2.circle(k,q,r,255,-1,cv2.LINE_AA)
        V={n:(c,k/255.) for n in("light","dark","color")}
    else:
        V={}
        for n,pg,to in(("light",D["cream"],D["ink"]),("dark",D["dark"],D["cream"]),("color",D["color"],D.get("colorText","#FFFFFF"))):
            C=contrast(f,pg);bad=(C<(1.9 if n=="light" else 2.7 if n=="dark" else 2))&S;t=rgb(to)[::-1].astype(np.float32)*255;g=f.copy();sb=bad.sum()/S.sum()
            if sb>.12:
                bn=(bad&neu).sum()/S.sum();bc=(bad&~neu).sum()/S.sum()
                if n=="color" and bc>.06: g[:]=t;note.append("on the brand-colour page the logo is one light colour")
                else:
                    if bn>.05:
                        lo=cv2.GaussianBlur((neu&((lum<130) if Y(pg)<.3 else (lum>150))).astype(np.float32),(0,0),1)[...,None];g=g*(1-lo)+t*lo
                    if bc>.06:
                        w=cv2.GaussianBlur(cv2.dilate((bad&~neu).astype(np.uint8),np.ones((5,5))).astype(np.float32),(0,0),1.2)[...,None]*(~neu)[...,None];z=.45;g=g*(1-w*z)+(np.float32([255,255,255]) if Y(pg)<.3 else np.float32([0,0,0]))*w*z
                    note.append(f"{n} pages: weak parts of the logo were {'lightened' if Y(pg)<.3 else 'darkened'}")
            V[n]=(g,al)
    for n,(c,q) in V.items():
        z=np.dstack([c,q*255]).clip(0,255).astype(np.uint8);k=min(1,1400/max(z.shape[:2]));cv2.imwrite(f"{p}/logo_{n}.png",cv2.resize(z,None,fx=k,fy=k,interpolation=cv2.INTER_AREA) if k<1 else z)
    return note
# ---- run ----
KEEP=("brand.json","logo_light.png","logo_dark.png","logo_color.png")
if a.export:
    with zipfile.ZipFile(a.export,"w",zipfile.ZIP_DEFLATED) as z: [z.write(f,os.path.basename(f)) for f in [f"{p}/{k}" for k in KEEP]+glob.glob(f"{p}/brandfont.*") if os.path.exists(f)]
    print("SAVED",a.export,"- give this file to the user for next time");sys.exit()
j=load(p);B=json.load(open(f"{p}/brand.json")) if os.path.exists(f"{p}/brand.json") else {}
if a.use:
    with zipfile.ZipFile(a.use) as z:
        for n in z.namelist():
            if n in KEEP or re.fullmatch(r"brandfont\.(ttf|otf|woff2?)",n): open(f"{p}/{n}","wb").write(z.read(n))
    B=json.load(open(f"{p}/brand.json"))
im=read(a.logo) if a.logo else None;C=[norm(x) for x in a.colors.split(",")] if a.colors else B.get("colors",[])
if im is not None and not a.colors:
    f,al,_=cut(im);n=dominant(f,al);print("COLOURS IN THE LOGO",", ".join(f"{h} {s:.0%}" for h,s in n));C=[h for h,_ in n if lch(h)[1]>.045] or ([] if j["palette"] else [h for h,_ in n])
D=palette(C) if C else {**dict(accent="#A8431F",light="#FF9A57",color="#A03E1C",dark="#0B0807",cream="#F3EDDF",ink="#0B0A08"),**j["palette"]}
if C: j["palette"]=D;j["paletteMode"]="brand";B["colors"]=C
else: print("no brand colour found: palette left as it is. Pick one from references/scenes.md or ask")
if im is not None:
    for s in logo(im,D): print("LOGO",s)
if a.font:
    e=os.path.splitext(a.font)[1].lower();assert e in(".ttf",".otf",".woff",".woff2"),"font must be ttf, otf, woff or woff2";[os.remove(x) for x in glob.glob(f"{p}/brandfont.*")];shutil.copy(a.font,f"{p}/brandfont{e}");B["font"]=f"brandfont{e}"
    try:
        from PIL import ImageFont
        t=ImageFont.truetype(a.font,60);g=lambda c:bytes(t.getmask(c));print("FONT",*[f"{n}: {'yes' if g(c)!=g(chr(0xFFFF)) else 'NO, Cairo is used for it'}" for n,c in(("Arabic","ع"),("Latin","R"))])
    except Exception: print("FONT saved, letters not checked: look at brand.jpg")
if B.get("font"): j["keyFont"]="brand";j["brandFont"]=B["font"]
for k in("handle","cta","corner"):
    if getattr(a,k) is not None: B[k]=getattr(a,k)
if B.get("corner"): j["logoCorner"]=B["corner"]
if a.calm: j["calm"]=True
if a.no_endcard: B["endcard"]=False
L=os.path.exists(f"{p}/logo_dark.png");j["auto"]["logo"]=L
if not L:
    print("!"*76)
    print("!! NO LOGO IN THIS PROJECT: no --logo was given and no logo_dark.png exists.")
    print("!! The reel will render with no brand mark. Pass the user's real mark: --logo LOGO.png")
    print("!"*76)
    if os.environ.get("REELKIT_REQUIRE_BRAND")=="1":sys.exit("REELKIT_REQUIRE_BRAND=1 but the brand step has no logo")
if B.get("endcard",True) and (L or B.get("handle") or B.get("cta")): j["outro"]={"dur":2.4,**j.get("outro",{}),"handle":B.get("handle",""),"cta":B.get("cta","")}
else: j.pop("outro",None)
json.dump(B,open(f"{p}/brand.json","w"),ensure_ascii=False,indent=1);save(p,j);load(p)
from playwright.sync_api import sync_playwright
fam="Brand,Cairo" if B.get("font") else "Ruqaa,Cairo" if j["keyFont"]=="ruqaa" else "Cairo";T=D.get("accentText",D["accent"]);sec=D.get("second",D["accent"]);on=lambda c:D["ink"] if con(c,D["ink"])>con(c,"#FFFFFF") else "#FFFFFF"
def panel(n,b,tx,ac,pl): return f'<div style="background:{b};color:{tx}">'+(f'<img src="/logo_{n}.png">' if L else "")+f'<p>كلام عادي Text</p><h1>كلمة</h1><h1 style="color:{ac}">مميزة</h1><b style="background:{pl};color:{on(pl)}">في صندوق</b><i>{B.get("handle","")}</i></div>'
css=open(f"{KIT}/engine/film.html").read().split("<style>")[1].split("body{")[0]+(f'@font-face{{font-family:Brand;src:url(/{B["font"]});font-weight:100 900}}' if B.get("font") else "")
open(f"{p}/brand.html","w").write(f'<!doctype html><meta charset=utf8><style>{css}body{{margin:0;display:flex;direction:rtl;font-family:Cairo}}div{{width:420px;height:800px;padding:34px;box-sizing:border-box}}img{{max-height:120px;max-width:300px;display:block}}p{{font-size:34px;margin:20px 0 0}}h1{{font:900 84px {fam};margin:4px 0}}b{{font:900 48px {fam};padding:4px 20px;border-radius:12px;display:inline-block;margin-top:14px}}i{{display:block;margin-top:22px;font-style:normal;font-size:26px;direction:ltr;text-align:right}}</style>'+panel("light",D["cream"],D["ink"],T,sec if con(sec,D["cream"])>1.35 else T)+panel("dark",D["dark"],"#FFF",D["light"],next(c for c in(sec,D["accent"],D["light"]) if con(c,D["dark"])>1.8))+panel("color",D["color"],D.get("colorText","#FFF"),D.get("onColor",D["ink"]),D["ink"] if con(D["ink"],D["color"])>3 else sec if con(sec,D["color"])>2 else D["cream"]))
with sync_playwright() as pw: b=launch(pw);g=b.new_page(viewport=dict(width=1260,height=800));g.goto(serve(p)+"/brand.html");g.evaluate("document.fonts.ready");g.wait_for_timeout(400);g.screenshot(path=f"{p}/brand.jpg",type="jpeg",quality=92);b.close()
print("PALETTE",json.dumps(D));print(f"READABLE accent on light {con(T,D['cream']):.1f}, accent on dark {con(D['light'],D['dark']):.1f}, words on colour {con(D.get('colorText','#FFFFFF'),D['color']):.1f}, accent on colour {con(D.get('onColor',D['ink']),D['color']):.1f} (3 or more is fine at this text size)");print("LOOK AT",f"{p}/brand.jpg")
