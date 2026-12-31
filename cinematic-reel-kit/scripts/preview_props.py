"""Render real 9:16 previews from the bundled engine, no video/model required.

python3 scripts/preview_props.py --output /tmp/gallery
python3 scripts/preview_props.py --only tree_storm seed_grow heart_heal --samples 3
Use REELKIT_CHROME to specify a working WebGL2 browser. No audio is generated.
"""
import argparse,base64,json,math,os
from pathlib import Path
from PIL import Image,ImageDraw
from common import serve,page,save
from playwright.sync_api import sync_playwright

LABELS={
'tree_storm':'الصبر على البلاء','seed_grow':'الصبر','quran_open':'تدبر','prayer_beads':'الذكر',
'prayer_rug':'الصلاة','prayer_window':'الدعاء','shared_arch':'المساندة','sand_hourglass':'مرور الوقت','mosque_arch':'الطمأنينة','crescent':'الهلال',
'heart_heal':'جبر القلب','heart_clean':'صفاء القلب','ark_storm':'النجاة','parting_sea':'الفرج',
'river_basket':'التوكل','well_water':'الرزق','candle_hope':'الأمل','rain_drought':'بعد الجفاف',
'wheat_growth':'السعي','sunrise_hope':'بعد العسر','guidance_compass':'الهداية','leaf_fall':'مرور العمر',
'ancient_well':'البئر','torn_shirt':'القميص','grain_storage':'الزرع','ancient_cave':'الكهف',
'ancient_city':'العبرة','two_paths':'الاختيار','footsteps_return':'الرجوع','bridge_crossing':'تجاوز الصعاب',
'new_page':'بداية جديدة','untangle_rope':'الفرج','palm_dates':'الثمر','sailing_boat':'الرحلة'
}
PALETTE={'accent':'#0C7A50','light':'#D7B46B','color':'#0B6341','dark':'#07130F','cream':'#F3EDDF','ink':'#0B0A08'}

def project(names,duration,quality,explicit=False,legacy=False):
    f=24;step=round(duration*f);n=len(names)*step
    sc=[]
    for i,name in enumerate(names):
        at=i*step/f
        lines=[{'t':('يا رب صبرني على' if name=='tree_storm' else 'معنى')+f'@{at:.4f}','role':'small'},
               {'t':('البلاء' if name=='tree_storm' else LABELS.get(name,'الحكاية'))+f'@{at+.55:.4f}','role':'accent'}]
        o={'at':at,'bg':'dark','prop':name,'lines':lines}
        if explicit:o['cues']=[at+min(.65,duration*.25)]
        sc.append(o)
    return {'visualStyle':'classic_props' if legacy else 'cinematic_world','quality3d':quality,'calm':True,'palette':PALETTE,'paletteMode':'auto_scene','keyFont':'ruqaa','scenes':sc,
            'cover':{'at':0,'bg':'dark','prop':'tree_storm','q':1.6,'lines':[{'t':'الصبر على البلاء','role':'accent'}]},
            'auto':{'fps':f,'fpsFrac':str(f),'segs':[[0,n,0]],'speech':n,'total':n,'frames':n,'tail':0}}

def grid(rows,out):
    # Each row corresponds to one scene; each column is a moment of motion.
    w,h=180,320;label=26;cols=min(9,len(rows)*len(rows[0][1]));samples=len(rows[0][1]);groups=max(1,cols//samples)
    full=Image.new('RGB',(groups*samples*w,math.ceil(len(rows)/groups)*(h+label)), '#151916');draw=ImageDraw.Draw(full)
    for i,(name,files) in enumerate(rows):
        x=(i%groups)*samples*w;y=(i//groups)*(h+label)
        draw.text((x+5,y+5),name,fill='#fff')
        for j,path in enumerate(files):
            im=Image.open(path).convert('RGB').resize((w,h),Image.Resampling.LANCZOS)
            full.paste(im,(x+j*w,y+label))
    full.save(out,quality=90)

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--output',default='prop-preview')
    ap.add_argument('--only',nargs='+')
    ap.add_argument('--quality',choices=['cinematic','draft','classic'],default='cinematic')
    ap.add_argument('--samples',type=int,choices=[1,2,3],default=2)
    ap.add_argument('--duration',type=float,default=3.5)
    ap.add_argument('--explicit-cues',action='store_true')
    ap.add_argument('--legacy',action='store_true',help='Use original miniature prop compositions')
    ap.add_argument('--seek-test',action='store_true')
    args=ap.parse_args()
    if not 1.5<=args.duration<=10:ap.error('--duration must be between 1.5 and 10 seconds')
    out=Path(args.output).resolve();out.mkdir(parents=True,exist_ok=True);pr=out/'project';pr.mkdir(exist_ok=True);frames=out/'frames';frames.mkdir(exist_ok=True)
    save(str(pr),project(['tree_storm'],args.duration,args.quality))
    with sync_playwright() as pw:
        url=serve(str(pr))+'/kit/film.html'+('?profile=draft' if args.quality=='draft' else '');b,g=page(pw,url)
        names=g.evaluate('window.PROPS')
        selected=args.only or names
        unknown=set(selected)-set(names)
        if unknown:raise SystemExit('Unknown prop(s): '+', '.join(sorted(unknown)))
        save(str(pr),project(selected,args.duration,args.quality,args.explicit_cues,args.legacy))
        g.reload();g.wait_for_function('window.READY',timeout=60000)
        info=g.evaluate('window.INFO')
        errors=[];g.on('pageerror',lambda e:errors.append(str(e)))
        rows=[];samples={1:[.72],2:[.34,.80],3:[.24,.53,.84]}[args.samples]
        for i,(name,meta) in enumerate(zip(selected,info)):
            files=[]
            for k,t in enumerate(samples):
                f=round((meta['start']+(meta['end']-meta['start'])*t)*24)
                data=g.evaluate('(n)=>frame(n)',f)
                dest=frames/f'{i:02d}-{name}-{k}.jpg';dest.write_bytes(base64.b64decode(data.split(',')[1]));files.append(dest)
                with Image.open(dest) as im:
                    if im.size!=((540,960) if args.quality=='draft' else (1080,1920)):raise RuntimeError(f'{name}: bad frame size {im.size}')
            rows.append((name,files));print(f'{i+1}/{len(selected)} {name}',*(meta.get('warn') or ['ok']),flush=True)
        if args.seek_test:
            # Force an evicted scene to rebuild and ensure same input/time
            # produces same pixels (within a small renderer tolerance).
            from PIL import ImageChops,ImageStat
            f=round((info[0]['start']+(info[0]['end']-info[0]['start'])*samples[0])*24)
            second=base64.b64decode(g.evaluate('(n)=>frame(n)',f).split(',')[1])
            import io
            a=Image.open(rows[0][1][0]).convert('RGB');c=Image.open(io.BytesIO(second)).convert('RGB')
            mean=sum(ImageStat.Stat(ImageChops.difference(a,c)).mean)/3
            print('SEEK mean pixel difference',round(mean,3),flush=True)
            if mean>2.0:errors.append('seek render changed unexpectedly')
        cover=g.evaluate('cover()')
        (out/'cover.jpg').write_bytes(base64.b64decode(cover['u'].split(',')[1]))
        b.close()
    for i in range(0,len(rows),15):grid(rows[i:i+15],out/f'gallery-{i//15+1:02d}.jpg')
    result={'quality':args.quality,'count':len(rows),'samples':samples,'errors':errors,'scenes':info}
    (out/'result.json').write_text(json.dumps(result,indent=2,ensure_ascii=False))
    if errors:raise RuntimeError('; '.join(errors))
    print(f'PASS: {len(rows)} props × {len(samples)} frames, plus cover. Review gallery files in {out}',flush=True)

if __name__=='__main__':main()
