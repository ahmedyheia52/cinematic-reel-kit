"""V3 decision compiler. The host AI reads analysis.json, authors a plan using
word indices (not invented subtitles), then compiles it. An offline fallback
chooses conservative edits using timing and broad themes; it is NOT an LLM.
Usage:
  director.py PROJECT analyze
  director.py PROJECT compile [--plan director-plan.json] [--footage card|full|cutout]
  director.py PROJECT audit
"""
import argparse, hashlib, json, math, re, sys, wave
from pathlib import Path
from common import KIT,load,save

TRANSITIONS={'hard_cut','match_cut','soft_dissolve','dip_black','dip_color','light_reveal','foreground_wipe','zoom_blur','pass_through','soft_focus','slide_up','slide_left'}
SHOTS={'wide','medium','detail','hero','overhead','locked','push','pull','arc','reveal'}
LIGHTS={'natural','low_key','hope','soft','silhouette'}
MOODS={'reflection','tension','hope','story','prayer','emphasis','neutral'}
MOTIONS={'classic','still','fade','fade_up','focus_in','weight_drop','scale_hit','soft_shake','light_sweep','word_hold','ink_reveal','mask_wipe','breath','float_in','phrase_replace'}
PALETTES={
 'faith':dict(accent='#0D7457',light='#E6C47F',color='#103D30',dark='#081713',cream='#F4EFE4',ink='#111B16'),
 'earth':dict(accent='#A36543',light='#E8C49A',color='#64412E',dark='#17110D',cream='#F3E8D7',ink='#1A130E'),
 'night':dict(accent='#476A82',light='#C6DAE2',color='#243A48',dark='#0B141D',cream='#E8ECEC',ink='#101820')}
THEMES=[
 ('patience','صبر ابتلا بلاء تحمل صمود شدة عسر patience suffer hardship', ['tree_storm','seed_grow','ark_storm','rock_obstacle']),
 ('hope','فرج أمل يسر خير نجاة رحمة رجاء hope mercy relief', ['tunnel_light','sunrise_hope','candle_hope','door']),
 ('guidance','هدايه هداية هدى نور طريق ضلال guidance light', ['oil_lamp','guidance_compass','two_paths','mosque_arch']),
 ('renewal','توبه توبة رجوع غفران ذنب استغفر تغيير بداية repentance forgiveness', ['footsteps_return','new_page','leaf_regrow','clear_water']),
 ('provision','رزق رزقه رزقك رزقنا زرع سعي حصاد رزقا provision harvest', ['well_water','wheat_growth','palm_dates','bird_provision']),
 ('time','وقت عمر زمن دنيا موت سنين سنوات time life years', ['candle_life','sundial','leaf_fall','sand_time']),
 ('heart','قلب قلوب جبر حزن ألم حب مشاعر heart grief', ['heart_heal','heart_clean','helping_hands','candle_hope']),
 ('water','ماء بحر موج مطر نهر سفينه سفينة water sea rain', ['stream_flow','sailing_boat','rain_drought','ark_storm']),
 ('faith','دعاء صلاه صلاة ذكر تسبيح سجود prayer worship', ['prayer_beads','prayer_rug','prayer_hands','mosque_arch']),
 ('stories','بئر كهف قميص قمح سفينه سفينة سلة well cave basket', ['ancient_well','ancient_cave','grain_storage','river_basket']),
]
WORLD_PROPS={'tree_storm','seed_grow','tunnel_light','candle_hope','sunrise_hope','ark_storm','parting_sea','ancient_cave','heart_heal','ancient_well'}
def die(s):raise ValueError(s)
def norm(s):
    s=re.sub(r'[\u064b-\u065f\u0670\u0640]','',s.lower())
    return re.sub(r'[^\w]','',s.translate(str.maketrans('أإآىة','ااايه')))
def tokens(s):return [norm(w) for w in s.split()]
def props_catalog():
    s=(Path(KIT)/'engine/props.js').read_text()
    # Parsing the declared keys is enough for the stock catalogue; runtime
    # INFO rejects unknown custom assets separately.
    return set(re.findall(r'^\s*(\w+):story\(',s,re.M)) | set('rock_lift rock_fall shatter chain_break lock door stairs infinity hourglass domino_row towers coins balloon balance water clay gift lantern ring_missing code_glyph paper_flip file_cards wifi browser orbit'.split())
def write(path,obj): Path(path).write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf-8')
def get_words(p,j):
    raw=json.loads((p/'words.json').read_text(encoding='utf-8'))
    end=j['auto']['speech']/j['auto']['fps'];rows=[];last=-1
    for i,r in enumerate(raw):
        if not isinstance(r,list) or len(r)<2:die(f'Invalid word at index {i}')
        w,t=r[:2]
        if not isinstance(w,str) or not w.strip() or not isinstance(t,(int,float)) or not math.isfinite(t) or t<last or t<0 or t>=end:die(f'Invalid or nonmonotonic word {i}: {r!r}')
        # One token per word in the existing engine. No new content.
        rows.append({'i':i,'word':w.strip(),'at':round(t,3)})
        last=t
    if not rows:die('No timestamped speech. Transcribe first; never invent captions.')
    return rows
def audio_stats(p):
    f=p/'a.wav'
    if not f.exists(): return {'available':False,'windows':[]}
    try:
        import numpy as np
        with wave.open(str(f),'rb') as w:
            sr=w.getframerate();ch=w.getnchannels();sz=w.getsampwidth();x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,ch).mean(axis=1)/32768 if sz==2 else None
        if x is None or len(x)<1:return {'available':False,'windows':[]}
        step=max(1,int(sr*.1));db=np.array([20*np.log10(np.sqrt(np.mean(x[i:i+step]**2))+1e-7) for i in range(0,len(x),step)])
        lo=float(np.percentile(db,10));hi=float(np.percentile(db,85));ratio=hi-lo
        # RMS is only a timing hint; never label emotions based on amplitude.
        pauses=[];start=None;threshold=min(-38,lo+5)
        for i,value in enumerate(list(db)+[100]):
            quiet=value<threshold and ratio>12
            if quiet and start is None:start=i
            if not quiet and start is not None:
                if i-start>=4:pauses.append([round(start*.1,2),round(i*.1,2)])
                start=None
        return {'available':True,'quiet_db':round(lo,1),'active_db':round(hi,1),'continuous_bed_possible':lo>-42,'pauses':pauses,'windows':[[round(i*.1,2),round(float(v),1)]for i,v in enumerate(db)]}
    except Exception as e:return {'available':False,'error':str(e),'windows':[]}
def phrase_ranges(rows,end):
    """Group into editable beats using punctuation and length; avoid blind 3s cuts."""
    n=len(rows);out=[];a=0
    for i,r in enumerate(rows):
        d=r['at']-rows[a]['at'];gap=(rows[i+1]['at']-r['at']) if i+1<n else end-r['at']
        boundary=r['word'].endswith(('.', '،','؛','؟','!','?',':'))
        if i+1==n or (d>=2.25 and (gap>=.60 or boundary)) or (d>=5.6 and gap>=.12) or d>=7.5 or i-a>=22:
            out.append([a,i+1]);a=i+1
    if len(out)>1 and end-rows[out[-1][0]]['at']<1.3:
        out[-2][1]=out[-1][1];out.pop()
    return out
def analyze(p,j,rows):
    audio=audio_stats(p);end=j['auto']['speech']/j['auto']['fps'];uncertain=[]
    if (p/'word_review.json').exists():
        uncertain=json.loads((p/'word_review.json').read_text())
    phrases=[]
    for a,b in phrase_ranges(rows,end):
        phrases.append({'start':a,'end':b,'at':rows[a]['at'],'text':' '.join(r['word'] for r in rows[a:b])})
    info={'duration':end,'words':rows,'phrases':phrases,'audio':audio,'uncertain_word_indices':uncertain,
          'catalogue':sorted(props_catalog()),'immersive_worlds':sorted(WORLD_PROPS),'note':'Indices zero-based; end exclusive. Preserve all source speech. Amplitude is timing evidence, not emotion.'}
    status=p/'transcription_status.json'
    if status.exists():
        from asr_consensus import digest
        st=json.loads(status.read_text(encoding='utf-8'))
        if st.get('transcript_sha256')==digest(json.loads((p/'words.json').read_text(encoding='utf-8'))):
            info['transcription_status']=st
            r=p/st.get('report','asr/source/consensus.json')
            if r.exists():
                report=json.loads(r.read_text(encoding='utf-8'))
                info['asr_review_windows']=report.get('review_windows',[])
        else:info['transcription_warning']='Words file has changed since ASR consensus; review provenance again.'
    write(p/'analysis.json',info);return info
def theme_for(rows):
    w=tokens(' '.join(r['word'] for r in rows))
    hits=[]
    for theme,words,props in THEMES:
        terms=tokens(words)
        score=sum(1 for x in w if any(x==q or (len(q)>=4 and x in ('ال'+q,'و'+q,'وال'+q,'ب'+q,'بال'+q)) for q in terms))
        hits.append((score,theme,props))
    return max(hits,key=lambda x:x[0])
def fallback(info,footage):
    beats=[];used={};last_prop=False
    for i,phrase in enumerate(info['phrases']):
        a,b=phrase['start'],phrase['end'];r=info['words'][a:b];score,theme,choices=theme_for(r)
        mood={'patience':'tension','hope':'hope','guidance':'reflection','renewal':'hope','faith':'prayer','stories':'story','heart':'reflection'}.get(theme,'neutral') if score else 'neutral'
        # Speaker is the anchor. Never select technology as a religious metaphor.
        choose=score>0 and i>0 and not last_prop and len(r)>=3
        if choose:
            prop=min(choices,key=lambda v:(used.get(v,0),choices.index(v)));used[prop]=used.get(prop,0)+1
            beats.append({'start':a,'end':b,'prop':prop,'mood':mood,'reason':'timed phrase, matching broad theme (offline heuristic)'})
        else:beats.append({'start':a,'end':b,'footage':footage,'mood':mood,'reason':'retain speaker, preserve context'})
        last_prop=choose
    return {'version':3,'mode':'offline_heuristic','palette':'faith','beats':beats}
def check_plan(plan,rows,catalog):
    beats=plan.get('beats')
    if not isinstance(beats,list) or not beats:die('plan.beats must be a nonempty list')
    n=len(rows);next_=0
    for i,b in enumerate(beats):
        if not isinstance(b,dict):die(f'Beat {i}: expected object')
        a,e=b.get('start'),b.get('end')
        if type(a)!=int or type(e)!=int or a!=next_ or e<=a or e>n:die(f'Beat {i}: contiguous word ranges required; expected start {next_}')
        next_=e
        if sum(bool(b.get(k)) for k in ('footage','prop','textOnly'))!=1:die(f'Beat {i}: exactly one of footage, prop, textOnly')
        if b.get('footage') and b['footage'] not in ('card','full','cutout'):die(f'Beat {i}: unsupported footage')
        if b.get('prop') and b['prop'] not in catalog:die(f'Beat {i}: unknown prop {b["prop"]}')
        for k,choices in [('mood',MOODS),('camera',SHOTS),('lighting',LIGHTS),('textMotion',MOTIONS)]:
            if k in b and b[k] not in choices:die(f'Beat {i}: invalid {k}')
        tr=b.get('transition')
        if tr is not None and tr not in TRANSITIONS:die(f'Beat {i}: invalid transition')
        for k in ('focusWord','cueWord'):
            if k in b and (type(b[k])!=int or not a<=b[k]<e):die(f'Beat {i}: invalid {k}')
        if 'transitionDuration' in b and (not isinstance(b['transitionDuration'],(int,float)) or not 0<=b['transitionDuration']<=1.2):die(f'Beat {i}: invalid transitionDuration')
        for m in b.get('cameraMoves',[]):
            if type(m.get('word'))!=int or not a<=m['word']<e or m.get('to') not in SHOTS:die(f'Beat {i}: invalid cameraMoves')
        forbidden={'lines','at','cues','opts','custom','duration','speed','text','audio','keep','source'}
        if b.keys() & forbidden:die(f'Beat {i}: supply indexed decisions only, not {b.keys()&forbidden}')
    if next_!=n:die('Plan does not include every speech word')
    return beats
def encode(r):return r['word'].replace('@','＠').replace('_','＿').replace(' ','_')+'@'+str(r['at'])
def captions(rows,a,b,beat):
    # Captions cover every timed word, divided into readable groups.
    # No text is synthesized and no letters are split.
    groups=[];u=a
    while u<b:
        e=u
        while e<b and e-u<7 and (e==u or sum(len(rows[k]['word'])+1 for k in range(u,e+1))<=46) and (e==u or rows[e]['at']-rows[u]['at']<=3.25):e+=1
        if e==u:e+=1
        groups.append((u,e));u=e
    L=[]
    for g,(u,e) in enumerate(groups):
        words=rows[u:e];length=sum(len(r['word']) for r in words)+len(words)-1
        key=beat.get('focusWord')
        # Choose the focus word only when it can remain in the spoken order.
        lines=[]
        if key is not None and u<=key<e and len(words)>=2:
            if u<key:lines.append((u,key,'small'))
            lines.append((key,key+1,'accent'))
            if key+1<e:lines.append((key+1,e,'small'))
        else:
            cut=u+max(1,(e-u)//2)
            if length>24 and e-u>=4:lines=[(u,cut,'small'),(cut,e,'mid')]
            else:lines=[(u,e,'accent' if length<=15 else 'mid')]
        for x,y,role in lines:
            line={'t':' '.join(encode(r) for r in rows[x:y]),'role':role,'group':g,'motion':'fade' if role=='small' else beat.get('textMotion','focus_in')}
            # Exit before the next group arrives, but never before the last
            # word in this group has had a brief visible hold.
            if g+1<len(groups):
                next_t=rows[groups[g+1][0]]['at'];line['out']=round(max(rows[e-1]['at']+.06,next_t-.13),3)
            L.append(line)
    return L
def compile_plan(p,j,rows,plan,footage):
    A=j['auto'];F=A['fps'];end=A['speech']/F
    if len(A['segs'])!=1 or A['segs'][0]!=[0,A['speech'],0] or abs(A['speech']-A['frames'])>2:
        die('V3 autonomous mode preserves full speech. Reinitialize project with no --keep cuts (old manually edited projects still render).')
    beats=check_plan(plan,rows,props_catalog());scenes=[];decisions=[]
    previous=None
    for i,b in enumerate(beats):
        a,e=b['start'],b['end'];at=0 if i==0 else max(rows[a-1]['at']+.035,rows[a]['at']-.07)
        next_t=(max(rows[e-1]['at']+.035,rows[e]['at']-.07) if e<len(rows) else A['speech']/F+A.get('tail',0))
        if next_t-at<.90:die(f'Beat {i} shorter than 0.9s; merge with neighbour')
        mood=b.get('mood','neutral');prop=b.get('prop');source=b.get('footage')
        # Source safety can be enforced by the user's host-AI visual inspection.
        if source and footage=='card':source='card'
        elif source=='cutout' and footage!='cutout':source=footage
        transition=b.get('transition')
        if i==0:transition='hard_cut'
        elif not transition:
            if mood=='hope' and prop and previous and previous.get('prop')!=prop:transition='light_reveal'
            elif mood in ('prayer','reflection') and prop and previous and previous.get('prop'):transition='soft_dissolve'
            else:transition='hard_cut'
        s={'at':round(at,3),'bg':'dark','transition':{'type':transition},'lines':captions(rows,a,e,b),
           'textMotion':b.get('textMotion','fade' if mood in ('prayer','reflection') else 'focus_in')}
        if 'transitionDuration' in b:s['transition']['duration']=b['transitionDuration']
        if prop:
            s.update(prop=prop,camera=b.get('camera','push' if mood in ('tension','emphasis') else 'pull' if mood=='hope' else 'wide'),lighting=b.get('lighting',{'tension':'low_key','hope':'hope','prayer':'soft'}.get(mood,'natural')))
            if 'cueWord' in b:s['cues']=[rows[b['cueWord']]['at']]
            if b.get('cameraMoves'):s['cameraMoves']=[{'at':rows[m['word']]['at'],'to':m['to']} for m in b['cameraMoves']]
            elif next_t-at>5.5 and mood in ('story','tension','hope'):
                # Same 3D instance and animation; camera can cut inside without resetting.
                q=rows[(a+e)//2]['at'];s['cameraMoves']=[{'at':q,'to':'detail' if mood=='tension' else 'hero' if mood=='hope' else 'arc'}]
            # Alternate visual compositions without breaking textual order.
            if prop in WORLD_PROPS:
                s['visual']='world'
                # Full-frame scenery needs modest captions with predictable contrast.
                for l in s['lines']:
                    l['slot']='bottom' if i%3==2 else 'top'
                    l['s']={'small':78,'mid':111,'accent':140}.get(l['role'],115)
            elif i%3==2:
                for l in s['lines']:l['slot']='bottom'
        elif source:
            s.update(footage=source,speakerShot='closer' if mood=='emphasis' and source=='full' else 'locked',punch=False)
        else:s['textMotion']='fade'
        scenes.append(s);decisions.append({'scene':i+1,'at':s['at'],'range':[a,e],'visual':prop or source or 'text','transition':transition,'mood':mood,'reason':str(b.get('reason','editorial choice'))[:240]});previous=s
    if not j.get('palette'):j['palette']=PALETTES.get(plan.get('palette'),PALETTES['faith'])
    j['calm']=True;j['quality3d']='cinematic';j['visualStyle']='cinematic_world';j['editing']={'version':4,'mode':plan.get('mode','host_ai'),'preserveSpeech':True,'audio':'voice_only','sourceTime':True}
    j['scenes']=scenes
    first=next((s for s in scenes if s.get('prop')),scenes[0])
    idx=scenes.index(first);a,e=beats[idx]['start'],beats[idx]['end']
    excerpt=' '.join(r['word'] for r in rows[a:min(e,a+4)])
    j['cover']={'at':first['at'],'bg':'dark','lines':[{'t':excerpt.replace('@','＠'),'role':'accent',**({'s':145} if first.get('prop') in WORLD_PROPS else {})}],**({'prop':first['prop'],'q':1.6,**({'visual':'world'} if first['prop'] in WORLD_PROPS else {})} if first.get('prop') else {'footage':first.get('footage','card')})}
    j.setdefault('device',{});j['device'].setdefault('chat',[])
    save(str(p),j);write(p/'director-decisions.json',{'mode':j['editing']['mode'],'preserved_words':len(rows),'preserved_source_frames':A['frames'],'decisions':decisions})
    return scenes
def audit(p,j,rows):
    A=j['auto'];issues=[];sc=j['scenes'];expected=[encode(r) for r in rows]
    actual=[w for s in sc for l in s.get('lines',[]) for w in l['t'].split()]
    if actual!=expected:issues.append('Caption sequence does not exactly match the timed transcript')
    if A['segs']!=[[0,A['speech'],0]]:issues.append('Source edit list is not full-length')
    if abs(A['speech']-A['frames'])>2:issues.append('Source video/voice duration discrepancy exceeds two frames')
    if any(x['at']>=y['at'] for x,y in zip(sc,sc[1:])):issues.append('Non-increasing scene starts')
    r={'mode':j.get('editing',{}).get('mode'),'scenes':len(sc),'words':len(expected),'caption_words':len(actual),'full_source':A['segs']==[[0,A['speech'],0]],'issues':issues}
    write(p/'director-audit.json',r);print(json.dumps(r,ensure_ascii=False));return not issues
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('project');a.add_argument('command',choices=['analyze','compile','audit']);a.add_argument('--plan');a.add_argument('--footage',choices=['card','full','cutout'],default='card');a=a.parse_args()
    p=Path(a.project).resolve();j=load(str(p));rows=get_words(p,j)
    if a.command=='audit':return 0 if audit(p,j,rows) else 1
    info=analyze(p,j,rows)
    if a.command=='analyze':print('Analysis:',p/'analysis.json',len(rows),'words',len(info['phrases']),'suggested phrase ranges');return 0
    plan=json.loads(Path(a.plan).read_text()) if a.plan else fallback(info,a.footage)
    if a.plan:plan['mode']='host_ai'
    sc=compile_plan(p,j,rows,plan,a.footage);write(p/'director-plan-used.json',plan)
    print('Compiled',len(sc),'scenes from',plan['mode'],'. Full speech unchanged.')
    return 0 if audit(p,j,rows) else 1
if __name__=='__main__':
    try:sys.exit(main())
    except (ValueError,KeyError,TypeError,FileNotFoundError) as e:sys.exit('Director: '+str(e))
