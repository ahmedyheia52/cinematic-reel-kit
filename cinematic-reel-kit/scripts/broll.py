"""V6 local B-roll preparation — explicitly authorized, silent source.
python scripts/broll.py PROJECT --manifest /path/manifest.json
Manifest paths resolve relative to the manifest. No external downloads.
"""
from __future__ import annotations
import argparse, hashlib, json, math, os, re, shutil, subprocess, tempfile
from pathlib import Path
from common import probe

ID=re.compile(r'[a-z][a-z0-9_-]{0,47}\Z')
MOODS={'reflection','tension','hope','story','prayer','emphasis','neutral'}

def load_catalog(p):
    path=p/'broll'/'catalog.json'
    if not path.exists():return {}
    data=json.loads(path.read_text(encoding='utf-8'));out={}
    for id,c in data.items():
        if not ID.fullmatch(id) or c.get('id')!=id:continue
        n=c.get('frames',0);fps=c.get('fps',0)
        if type(n)!=int or n<1 or type(fps) not in (int,float) or fps<=0 or not math.isfinite(fps):continue
        if not (c.get('source') and c.get('license') and c.get('permission') is True):continue
        if not all((p/'broll'/id/f'{k}.jpg').is_file() for k in range(n)):continue
        if not isinstance(c.get('tags'),list) or not all(isinstance(x,str) for x in c['tags']):continue
        out[id]=dict(c,duration=n/fps)
    return out

def prepare(p,manifest):
    data=json.loads(manifest.read_text(encoding='utf-8'));clips=data.get('clips')
    if not isinstance(clips,list) or not clips or len(clips)>40:raise ValueError('Manifest needs 1–40 authorized clips')
    root=p/'broll';root.mkdir(parents=True,exist_ok=True);catalog=load_catalog(p);seen=set()
    for c in clips:
        id=c['id']
        if not isinstance(id,str) or not ID.fullmatch(id) or id in seen:raise ValueError('Invalid or duplicate clip ID')
        seen.add(id)
        if c.get('permission') is not True or not all(isinstance(c.get(k),str) and c[k].strip() for k in ('source','license','file')):raise ValueError(f'{id}: provenance, permission and local source required')
        tags=c.get('tags',[]);moods=c.get('moods',[])
        if not isinstance(tags,list) or not tags or not all(isinstance(x,str) and x.strip() for x in tags) or not isinstance(moods,list) or any(x not in MOODS for x in moods):raise ValueError(f'{id}: supply meaningful tags and valid moods')
        src=(manifest.parent/c['file']).resolve()
        if not src.is_file():raise ValueError(f'{id}: local clip missing; remote downloads are not supported')
        i=probe(str(src));start=float(c.get('start',0));dur=float(c.get('duration',min(15,i['dur']-start)))
        if not all(map(math.isfinite,(start,dur))) or start<0 or not .7<=dur<=25 or start+dur>i['dur']+.03:raise ValueError(f'{id}: invalid range (0.7–25s)')
        focus=float(c.get('focus',.5))
        if not math.isfinite(focus) or not 0<=focus<=1:raise ValueError(f'{id}: focus must be 0..1')
        # Decode once to deterministic portrait JPG sequence, no audio track.
        # At native <=24 fps use source fps rounded to avoid frame duplication.
        fps=max(1,min(24,round(i['fps'])))
        sha=hashlib.sha256()
        with src.open('rb') as f:
            for chunk in iter(lambda:f.read(1024*1024),b''):sha.update(chunk)
        with tempfile.TemporaryDirectory(prefix='prep-',dir=root) as tmp:
            td=Path(tmp);vf=f'fps={fps},scale=1080:1920:force_original_aspect_ratio=increase:force_divisible_by=2,crop=1080:1920:(iw-1080)*{focus}:(ih-1920)/2,setsar=1'
            subprocess.run(['ffmpeg','-nostdin','-v','error','-threads','2','-ss',str(start),'-i',str(src),'-t',str(dur),'-an','-sn','-dn','-vf',vf,'-threads','2','-q:v','3','-start_number','0',str(td/'%d.jpg')],check=True,timeout=180)
            n=len(list(td.glob('*.jpg')))
            if not n or any(not (td/f'{k}.jpg').exists() for k in range(n)):raise ValueError(f'{id}: frame extraction failed')
            dest=root/id
            if dest.exists():shutil.rmtree(dest)
            shutil.move(str(td),str(dest))
        catalog[id]={'id':id,'source':c['source'],'license':c['license'],'permission':True,'tags':tags,'moods':moods,'sha256':sha.hexdigest(),'source_start':start,'frames':n,'fps':fps,'duration':n/fps,'crop_focus':focus,'width':1080,'height':1920}
        # Atomic catalogue update, no changes to the user's clip.
        tmp=root/'catalog.tmp';tmp.write_text(json.dumps(catalog,ensure_ascii=False,indent=2),encoding='utf-8');os.replace(tmp,root/'catalog.json')
        print(id,n,'silent frames prepared')
    return catalog

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('project');a.add_argument('--manifest',required=True);a=a.parse_args()
    prepare(Path(a.project).resolve(),Path(a.manifest).resolve())
if __name__=='__main__':
    try:main()
    except (OSError,ValueError,KeyError,subprocess.SubprocessError) as e:raise SystemExit('B-roll: '+str(e))
