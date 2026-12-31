"""python3 project.py PROJECT_DIR init [--keep "0.9-3.8,11.5-20"] [--tail 1.0]   creates project.json: frame rate, edit list (source seconds to keep; default = everything)
   Logo and colours: brand.py"""
import sys,os,glob
from common import *
p,c=sys.argv[1:3]
from policy_gate import validate as require_policy
require_policy(p)
assert c=="init","only init here; logo and colours: python3 brand.py"
if 1:
    s=os.path.basename(next(f for f in glob.glob(f"{p}/src.*")));i=probe(f"{p}/{s}");f=i["fps"];fr="24000/1001" if abs(f-23.976)<.02 else "30000/1001" if abs(f-29.97)<.02 else "24" if abs(f-24)<.02 else "25" if abs(f-25)<.05 else "30";F=float(Fraction(fr));N=max(1,int(i["dur"]*F))
    k=sys.argv[sys.argv.index("--keep")+1] if "--keep" in sys.argv else f"0-{i['dur']}";o=0;S=[]
    for z in k.split(","):
        try: a,b=[min(N,max(0,round(float(v)*F))) for v in z.split("-")]
        except ValueError: raise SystemExit("Invalid --keep range: "+z)
        if b<=a or (S and a<S[-1][1]): raise SystemExit("Keep ranges must be positive, ordered and non-overlapping: "+z)
        S.append([a,b,o]);o+=b-a
    t=float(sys.argv[sys.argv.index("--tail")+1]) if "--tail" in sys.argv else (.0 if len(S)==1 and "--keep" not in sys.argv else .9)
    if t<0: raise SystemExit("--tail must be non-negative")
    j=load(p) if os.path.exists(f"{p}/project.json") else {"palette":{},"keyFont":"ruqaa","quality3d":"cinematic","source":"","logoCorner":"left","scenes":[],"device":{"chat":[]}}
    j["src"]=s;j["auto"]={**j.get("auto",{}),"fps":F,"fpsFrac":fr,"segs":S,"speech":o,"tail":t,"total":o+round(t*F),"frames":N,"logo":os.path.exists(f"{p}/logo_dark.png")};save(p,j);j=load(p);print("fps",fr,"kept",round(o/F,2),"s, total",round(j["auto"]["total"]/F,2),"s")
