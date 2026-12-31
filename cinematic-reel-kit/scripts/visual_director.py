"""V6 visual evidence, pacing, state and quality safeguards.

The offline rules are deterministic heuristics, not emotion recognition or a
semantic model. The host interprets the talk and may author explicit decisions.
"""
from __future__ import annotations
import json, math, re
from collections import Counter
from pathlib import Path
import statistics as st

MODE_RANK={'card':0,'full':1,'cutout':2}
LAYOUTS={'speaker_card','speaker_cutout'}
OVERLAYS={'dust','mist','light_leak','grain','rays'}
SPEAKER_SHOTS={'locked','closer','slow_push','slow_pull','gentle_drift'}
NEW_CUTS={'smash_cut','shadow_wipe','dust_reveal','film_burn','rack_focus','motion_wipe'}
NEW_SHOTS={'dolly_in','dolly_out','truck_left','truck_right','crane','parallax'}
NEW_TEXT={'word_highlight','quiet_reveal','caption_hold'}

def load_json(path,default):
    try:return json.loads(Path(path).read_text(encoding='utf-8'))
    except (OSError,ValueError):return default

def speech_features(p,rows,end):
    """Quantitative evidence only: pause, rate, energy and optional pitch.
    Pitch uses autocorrelation of a short window; unvoiced/low-confidence is null.
    """
    try:
        import numpy as np, wave
        with wave.open(str(p/'a.wav'),'rb') as w:
            sr=w.getframerate();ch=w.getnchannels();sz=w.getsampwidth()
            if sz!=2:return {'available':False,'windows':[],'note':'Expected PCM16'}
            x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,ch).mean(axis=1)/32768
        if sr<=0 or not len(x):return {'available':False,'windows':[]}
        windows=[]
        rate=min(sr,4000);dec=max(1,sr//rate);rate=sr/dec
        for sec in range(math.ceil(end)):
            a=x[int(sec*sr):int((sec+1)*sr)];pitch=[]
            if len(a):
                db=float(20*np.log10(np.sqrt(np.mean(a*a))+1e-7))
                for t in (.16,.42,.68):
                    q=a[int(t*sr):int((t+.065)*sr):dec]
                    if len(q)<rate*.045:continue
                    q=q-q.mean()
                    if np.sqrt(np.mean(q*q))<.008:continue
                    q*=np.hanning(len(q));c=np.correlate(q,q,'full')[len(q)-1:]
                    if c[0]<1e-9:continue
                    lo=max(1,int(rate/320));hi=min(len(c)-1,int(rate/75))
                    if hi<=lo:continue
                    l=lo+int(np.argmax(c[lo:hi+1]));conf=float(c[l]/c[0])
                    if conf>.42:pitch.append(rate/l)
            else:db=-140.
            windows.append({'at':sec,'rms_db':round(db,1),'pitch_hz':round(st.median(pitch),1) if pitch else None,
                            'words_per_second':sum(sec<=r['at']<sec+1 for r in rows)})
        return {'available':True,'windows':windows,'note':'RMS/pitch/rate are timing cues, not an emotion label or a reliable identity indicator.'}
    except Exception as e:return {'available':False,'windows':[],'note':str(e)[:140]}

def visual_evidence(p,j,*,samples=18):
    """Sample the prepared original, not generated props. Optional local face
    detector is a framing hint, never identity/expression recognition.
    Cutout mask stats are necessary but NOT sufficient for a clean cutout.
    """
    try:
        import numpy as np
        from PIL import Image
        A=j['auto'];N=A['frames'];fps=A['fps'];out=[]
        src=p/j.get('src','src.mp4');shape=None
        if src.is_file():
            from common import probe
            try:shape=probe(str(src))
            except Exception:pass
        detector=None
        try:
            import cv2
            detector=cv2.CascadeClassifier(cv2.data.haarcascades+'haarcascade_frontalface_default.xml')
            if detector.empty():detector=None
        except Exception:pass
        ids=sorted(set(round(i*(N-1)/max(1,samples-1)) for i in range(samples)))
        prev=None
        for n in ids:
            q=p/'q'/f'{n}.jpg'
            if not q.exists():continue
            with Image.open(q) as im:
                iw,ih=im.size;im=im.convert('L').resize((270,480));arr=np.asarray(im,dtype=float)
            sharp=float(np.var(arr[1:-1,2:]+arr[1:-1,:-2]+arr[2:,1:-1]+arr[:-2,1:-1]-4*arr[1:-1,1:-1]))
            faces=[]
            if detector is not None:
                faces=detector.detectMultiScale(arr.astype('uint8'),scaleFactor=1.1,minNeighbors=5,minSize=(24,24))
            face=None
            if len(faces)==1:
                x,y,w,h=map(int,faces[0]);face={'x':round(x/270,3),'y':round(y/480,3),'w':round(w/270,3),'h':round(h/480,3)}
            motion=float(np.mean(np.abs(arr-prev)))/255 if prev is not None else None;prev=arr
            mask=None;f=p/'p'/f'{n}.webp'
            if f.exists():
                with Image.open(f) as im:
                    if 'A' in im.getbands():
                        a=np.asarray(im.getchannel('A').resize((135,240)),dtype=float)/255
                        area=float(np.mean(a>.5));soft=float(np.mean((a>.12)&(a<.88)))
                        mask={'area':round(area,3),'soft':round(soft,3),'plausible':.055<area<.85 and soft<.16}
            out.append({'at':round(n/fps,3),'frame':n,'brightness':round(float(arr.mean()),1),'sharp_proxy':round(sharp,1),'motion_proxy':round(motion,3) if motion is not None else None,'face':face,'face_count':len(faces),'cutout':mask})
        # A host can explicitly attest full/cutout after visually checking the
        # real preview. The program itself does not assert aesthetic quality.
        return {'available':bool(out),'source_dimensions':{k:shape[k] for k in ('w','h')} if shape else None,'face_detector':detector is not None,
                'samples':out,'note':'Prepared-frame metrics are proxies, not face identity, emotion, or a visual-quality certification.'}
    except Exception as e:return {'available':False,'samples':[],'note':str(e)[:160]}

def local_samples(evidence,a,b):
    all_=evidence.get('samples',[])
    center=(a+b)/2
    near=[s for s in all_ if a<=s['at']<b]
    if near:return near
    if all_:
        near=min(all_,key=lambda s:abs(s['at']-center))
        if abs(near['at']-center)<=3:return [near]
    return []

def safe_mode(evidence,a,b,ceiling='card',*,approved=False):
    """Auto is cautious. Host-approved full/cutout keeps existing override
    semantics except obvious mask failure/missing prepared assets."""
    s=local_samples(evidence,a,b);dims=evidence.get('source_dimensions') or {}
    safe_faces=[x for x in s if x.get('face') and x['face']['w']>=.16 and x['face']['y']+x['face']['h']<=.51 and x['sharp_proxy']>=28 and 32<=x['brightness']<=228]
    full_ok=bool(s) and len(safe_faces)>=math.ceil(len(s)*.7) and dims.get('h',0)>=480 and dims.get('w',0)>=360
    mask_ok=bool(s) and all(x.get('cutout') and x['cutout']['plausible'] for x in s)
    if ceiling=='card':return 'card','safe ceiling card'
    if ceiling=='cutout' and approved and mask_ok:return 'cutout','host approved cutout; sampled masks plausible'
    if ceiling in ('full','cutout') and approved and not s:return ('full' if ceiling=='full' else 'card'),'host-approved full or unavailable mask evidence'
    if full_ok:return 'full','sampled face placement, exposure and sharpness support full'
    if approved and ceiling=='full' and (not evidence.get('face_detector') or not s):return 'full','host approved full; automatic face detection unavailable'
    return 'card','conservative fallback: insufficient full/cutout evidence'

def phase(t,total):
    p=t/max(total,.01)
    return 'opening' if p<.10 else 'setup' if p<.28 else 'development' if p<.68 else 'resolution' if p>.88 else 'late_development'

def pacing(info,a,b):
    rows=info['words'];start=rows[a]['at'];end=rows[b]['at'] if b<len(rows) else info['duration']
    duration=max(.01,end-start);rate=(b-a)/duration
    # Use speech measurements to control motion intensity, never infer feelings
    # from vocal characteristics alone. Temporal phase is not semantic climax.
    features=[x for x in info.get('prosody',{}).get('windows',[]) if start<=x['at']<end]
    level=st.median([x['rms_db'] for x in features]) if features else None
    intensity=round(max(.2,min(.85,.32+.075*rate)),2)
    return {'phase':phase((start+end)/2,info['duration']),'duration':round(duration,2),'speech_rate':round(rate,2),'rms_db':level,'motion_intensity':intensity}

class Memory:
    def __init__(self):self.visuals=Counter();self.cuts=Counter();self.last=None;self.last_speaker=-10.;self.history=[]
    def remember(self,b,at):
        key=b.get('prop') or b.get('broll') or b.get('footage') or 'text'
        self.visuals[key]+=1;self.cuts[b.get('transition','hard_cut')]+=1
        if b.get('footage') or b.get('composite'):self.last_speaker=at
        self.last=b;self.history.append(key)
    def choose_prop(self,choices):
        return min(choices,key=lambda v:(self.visuals[v],v==self.last.get('prop') if self.last else False,choices.index(v)))
    def transition(self,b,*,pause=False):
        if not self.last:return 'hard_cut'
        if (b.get('footage') and self.last.get('footage')) and not b.get('composite'):return 'hard_cut'
        mood=b.get('mood','neutral');prior=self.last.get('mood','neutral')
        choices=['hard_cut']
        if mood=='hope' and prior in ('tension','reflection'):choices=['light_reveal','shadow_wipe','soft_dissolve','hard_cut']
        elif mood in ('prayer','reflection') and pause:choices=['soft_dissolve','rack_focus','hard_cut']
        elif mood=='emphasis':choices=['smash_cut','hard_cut']
        elif b.get('prop') and self.last.get('prop'):choices=['match_cut','hard_cut']
        # Match cut requires authored shape evidence, not just two props.
        choices=[x for x in choices if x!='match_cut']
        return min(choices,key=lambda x:(2*(self.last.get('transition')==x and x!='hard_cut')+self.cuts[x]*.20+choices.index(x)*.45,choices.index(x)))

def library_match(catalog,text,mood,seconds,used):
    norm=lambda s:re.sub(r'[^\w\s]','',re.sub(r'[\u064b-\u065f\u0670]','',s.lower())).translate(str.maketrans('أإآىة','ااايه'))
    hay=set(norm(text).split());scores=[]
    for id,c in catalog.items():
        if c.get('duration',0)<seconds+.3:continue
        tags={norm(str(x)) for x in c.get('tags',[])}
        words=sum(bool(t and (t in norm(text) if ' ' in t else t in hay)) for t in tags)
        if not words:continue
        score=words*3+(mood in c.get('moods',[]))-used[id]*2
        scores.append((score,id))
    return max(scores)[1] if scores and max(scores)[0]>0 else None

def plan_v6(info,ceiling,theme_for):
    beats=[];mem=Memory();uncertain=set(info.get('uncertain_word_indices',[]));ev=info.get('visual_evidence',{})
    for i,phrase in enumerate(info['phrases']):
        a,b=phrase['start'],phrase['end'];r=info['words'][a:b];at=r[0]['at'];pe=pacing(info,a,b);sec=pe['duration']
        score,theme,choices=theme_for(r)
        mood={'patience':'tension','hope':'hope','guidance':'reflection','renewal':'hope','faith':'prayer','stories':'story','heart':'reflection'}.get(theme,'neutral') if score else 'neutral'
        # Unverified lines stay on speaker. Don't illustrate an ASR mistake.
        risky=any(x in uncertain for x in range(a,b))
        # First/last, or long absence of speaker, anchor the narration.
        anchor=i==0 or i==len(info['phrases'])-1 or at-mem.last_speaker>12
        mode,why=safe_mode(ev,at,at+sec,ceiling,approved=ceiling in ('full','cutout'))
        beat={'start':a,'end':b,'mood':mood,'pacing':pe,'reason':why,'footage':mode}
        if not anchor and not risky and score and len(r)>=3 and sec>=1.8 and not (mem.last and (mem.last.get('prop') or mem.last.get('broll'))):
            id=library_match(info.get('broll_catalog',{}),phrase['text'],mood,sec,mem.visuals)
            del beat['footage']
            if id:beat['broll']=id;beat['reason']='approved local B-roll tags match phrase (heuristic; host reviews meaning)'
            else:
                prop=mem.choose_prop(choices);beat['prop']=prop;beat['camera']='dolly_in' if mood=='tension' else 'dolly_out' if mood=='hope' else 'parallax'
                beat['reason']='broad theme + whole-reel repetition rule (offline heuristic)'
            # Retain the speaker in selected long symbolic beats, rather
            # than mechanically alternating speaker and full-frame art.
            if sec>=4.2 and score>=2 and i%3==1 and (id or beat.get('prop') in {'tree_storm','seed_grow','tunnel_light','sunrise_hope','ancient_cave','ancient_well','prayer_window','shared_arch','wheat_growth','sailing_boat','oil_lamp'}):
                beat['footage']='cutout' if mode=='cutout' else 'card'
                beat['composite']='speaker_cutout' if mode=='cutout' else 'speaker_card'
                beat['reason']+='; speaker retained in inset'
            if mood in ('hope','reflection') and not beat.get('composite'):beat['overlay']='dust' if mood=='hope' else 'mist'
        elif not anchor and not risky and not score and sec>=4.3 and i%4==2 and not (mem.last and (mem.last.get('prop') or mem.last.get('broll'))):
            # An occasional atmospheric establishing shot, not a claim that
            # any word corresponds to a religious symbol.
            beat.pop('footage',None);beat['prop']=mem.choose_prop(['sunrise_hope','olive_branch','wheat_growth'])
            beat['camera']='wide';beat['reason']='neutral scenic breathing room (no claimed word-symbol relation)'
        else:
            beat['speakerShot']='slow_push' if mode=='full' and mood in ('emphasis','reflection') and pe['speech_rate']<4 else 'locked'
            if risky:beat['reason']+='; uncertain words, keep speaker'
        pause=any(abs(at-y)<.8 or x<=at<=y for x,y in info.get('audio',{}).get('pauses',[]))
        beat['transition']=mem.transition(beat,pause=pause)
        if beat['transition'] not in ('hard_cut','match_cut','smash_cut'):
            beat['transitionDuration']=round(min(.46,sec*.18),2)
            beat['transitionBias']='lead' if pause else 'carry' if mood in ('prayer','reflection') else 'balanced'
        beat['textMotion']='quiet_reveal' if mood in ('reflection','prayer') else 'word_highlight'
        mem.remember(beat,at);beats.append(beat)
    # One coherent palette per reel; source-supplied palette still wins.
    moods=Counter(b['mood'] for b in beats)
    palette='earth' if moods['story']>max(1,moods['hope']+moods['prayer']) else 'night' if moods['tension']>max(2,moods['hope']+moods['reflection'])*2 else 'faith'
    return {'version':6,'mode':'offline_heuristic_v6','palette':palette,'beats':beats,
            'note':'No semantic or emotion model in standalone fallback. Host reviews content and visuals.'}

def qc_scenes(p,j,rows,decisions):
    """Structural review and deterministic safe repair. Browser visual warnings
    are separate; never claim aesthetic/semantic checks have been performed."""
    ev=load_json(p/'visual-evidence.json',{});A=j['auto'];fps=A['fps'];N=A['frames'];fix=[];warnings=[]
    catalog=j.get('brollAssets',{})
    for i,s in enumerate(j['scenes']):
        a=s['at'];b=j['scenes'][i+1]['at'] if i+1<len(j['scenes']) else A['speech']/fps
        mode=s.get('footage');layout=s.get('composite')
        if mode=='cutout' or layout=='speaker_cutout':
            # Check every required source mask exists; the poster can then
            # inspect visual edges. Missing masks never reach the renderer.
            head=load_json(p/'head.json',[]);valid_head=isinstance(head,list) and len(head)>=N and all(isinstance(x,list) and len(x)==2 and all(isinstance(v,(int,float)) and math.isfinite(v) for v in x) for x in head)
            prep=valid_head and all((p/'p'/f'{n}.webp').is_file() for n in range(max(0,int(a*fps)-int(fps*1.2)),min(N,math.ceil(b*fps)+int(fps*1.2)+1)))
            samples=local_samples(ev,a,b)
            maskbad=bool(samples) and any(not x.get('cutout') or not x['cutout']['plausible'] for x in samples)
            if not prep or maskbad:
                if layout=='speaker_cutout':s['composite']='speaker_card'
                s['footage']='card';fix.append({'scene':i+1,'repair':'cutout -> card (missing/unreliable prepared mask)'})
        if s.get('footage')=='full' and not layout and ev.get('face_detector'):
            samples=local_samples(ev,a,b)
            evidence_bad=[x for x in samples if x.get('face_count',0)>1 or x.get('face') and x['face']['y']+x['face']['h']>.56 or x['sharp_proxy']<12 or x['brightness']<20]
            if samples and len(evidence_bad)>=math.ceil(len(samples)*.7):
                s['footage']='card';s['speakerShot']='locked';fix.append({'scene':i+1,'repair':'full -> card (sampled framing/exposure/clarity risk)'})
        if s.get('broll'):
            c=catalog.get(s['broll'],{})
            if not c or c.get('duration',0)<b-a+.3:
                s.pop('broll',None);s.pop('composite',None);s.pop('prop',None);s['footage']='card';fix.append({'scene':i+1,'repair':'B-roll -> card (asset unavailable/too short)'})
        if s.get('composite') and s.get('overlay')=='light_leak':
            s.pop('overlay');fix.append({'scene':i+1,'repair':'removed competing foreground effect'})
        # Limit elaborate transitions and make last first-pass safe.
        tr=s.get('transition',{})
        if isinstance(tr,dict) and tr.get('duration',0)>min(.65,(b-a)*.25):
            tr['duration']=round(min(.65,(b-a)*.25),3);fix.append({'scene':i+1,'repair':'shortened transition'})
        if i and s.get('overlay') and s.get('overlay')==j['scenes'][i-1].get('overlay'):
            s.pop('overlay');fix.append({'scene':i+1,'repair':'removed repeated overlay'})
        if i and s.get('prop') and s['prop']==j['scenes'][i-1].get('prop'):warnings.append({'scene':i+1,'warning':'same adjacent prop: host check continuity instead of resetting animation'})
        d=decisions[i]
        d.update(visual=s.get('prop') or s.get('broll') or s.get('footage') or 'text',footage=s.get('footage'),composite=s.get('composite'),overlay=s.get('overlay'))
    return {'version':6,'repairs':fix,'warnings':warnings,'visual_review_required':True,'scope':'structural checks: assets, cutout masks, transition duration, redundant layers; no claim of semantic/face/actual pixel review'}
