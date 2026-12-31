"""Runtime regression smoke test, no speech model or input clip needed."""
import sys,tempfile,json,hashlib,io
import numpy as np
from PIL import Image
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from director import props_catalog,compile_plan,audit,TRANSITIONS,SHOTS, LIGHTS,MOTIONS
from common import serve,page,grab
from playwright.sync_api import sync_playwright
def main():
    with tempfile.TemporaryDirectory() as temp:
        p=Path(temp);F=12
        trs=sorted(TRANSITIONS);N=(len(trs)+1)*36
        j={'auto':{'fps':F,'fpsFrac':'12','speech':N,'frames':N,'total':N,'tail':0,'segs':[[0,N,0]],'logo':False},'palette':{},'src':'src.mp4','scenes':[]}
        props=['tree_storm','candle_hope','seed_grow','heart_heal','sunrise_hope']
        rows=[];beats=[]
        for i,tr in enumerate(['hard_cut']+trs):
            a=len(rows)
            for k,w in enumerate(['الصبر','مفتاح','الفرج']):rows.append({'i':a+k,'word':w,'at':i*3+.2+k*.6})
            beats.append(dict(start=a,end=a+3,prop=props[i%len(props)],transition=tr,camera=sorted(SHOTS)[i%len(SHOTS)],lighting=sorted(LIGHTS)[i%len(LIGHTS)],textMotion=sorted(MOTIONS)[i%len(MOTIONS)],reason='test'))
        assert len(props_catalog())==75,len(props_catalog())
        compile_plan(p,j,rows,{'beats':beats},'card')
        assert audit(p,j,rows)
        j['quality3d']='draft';(p/'project.json').write_text(json.dumps(j))
        with sync_playwright() as pw:
            b,g=page(pw,serve(str(p))+'/kit/film.html?draft=1')
            try:
                info=g.evaluate('INFO');assert not any(s['warn'] for s in info),info
                assert set(g.evaluate('TRANSITIONS'))==TRANSITIONS
                for i,s in enumerate(info[1:],1):
                    f=round(s['start']*F)
                    a=grab(g,max(0,f-2));mid=grab(g,f);z=grab(g,min(N-1,f+4))
                    again=grab(g,f)
                    x=np.asarray(Image.open(io.BytesIO(mid)),dtype=np.int16);y=np.asarray(Image.open(io.BytesIO(again)),dtype=np.int16)
                    diff=np.abs(x-y);mae=float(diff.mean());changed=float((diff>10).mean());print('seek delta',s['transition'],mae,changed,flush=True)
                    if mae>.5 or changed>.01: print('SEEK DIFFERENCE',s['transition'],mae,changed,flush=True);Path('/tmp/seek-a.jpg').write_bytes(mid);Path('/tmp/seek-b.jpg').write_bytes(again)
                    assert mae<=.5 and changed<=.01,('nondeterministic',s['transition'],mae,changed)
                    assert a!=z,('visuals identical',s['transition'])
                    print(s['transition'],'ok',flush=True)
                print('PASS: 75 IDs, current transition/camera/lighting catalogue represented, exact transcript order, deterministic seeking')
            finally:b.close()
if __name__=='__main__':main()
