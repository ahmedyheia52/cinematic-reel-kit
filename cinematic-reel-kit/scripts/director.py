"""V3 decision compiler. The host AI reads analysis.json, authors a plan using
word indices (not invented subtitles), then compiles it. An offline fallback
chooses conservative edits using timing and broad themes; it is NOT an LLM.
Usage:
  director.py PROJECT analyze
  director.py PROJECT compile [--plan director-plan.json] [--footage card|full|cutout]
  director.py PROJECT audit
"""
import argparse, hashlib, json, math, os, re, sys, wave
from pathlib import Path
from common import KIT,load,save
from visual_director import (visual_evidence,speech_features,plan_v6,qc_scenes, safe_mode, LAYOUTS,OVERLAYS,SPEAKER_SHOTS,NEW_CUTS,NEW_SHOTS,NEW_TEXT)
from broll import load_catalog
from visual_styles_v10 import classify_style,validate_style,STYLES,PAGE_STYLES,CUTOUT_STYLES,PORTRAIT_HEAD_TOP,portrait_zone

def cutout_meta(p):
    try:return json.loads((Path(p)/'cutout-meta.json').read_text())
    except Exception:return {}

def cutout_colour(p,n):
    """True when the prepared cut-out frame still holds colour. The portrait
    style shows the real speaker in colour, so a luminance-only mask is refused."""
    from PIL import Image
    f=Path(p)/'p'/f'{int(n)}.webp'
    if not f.is_file():return None
    try:
        im=Image.open(f).convert('RGB')
    except Exception:
        return None
    w,h=im.size;px=im.load();worst=0
    for y in range(max(1,h//10),h,max(1,h//20)):
        for x in range(max(1,w//10),w,max(1,w//20)):
            r,g,b=px[x,y];worst=max(worst,abs(r-g)+abs(g-b))
    return worst>6

CARD_PLACEMENTS=('top','middle','bottom')
TYPOGRAPHY_STYLES=('cinematic','editorial','quiet','statement')

TRANSITIONS={'hard_cut','match_cut','soft_dissolve','dip_black','dip_color','light_reveal','foreground_wipe','zoom_blur','pass_through','soft_focus','slide_up','slide_left'} | NEW_CUTS
SHOTS={'wide','medium','detail','hero','overhead','locked','push','pull','arc','reveal'} | NEW_SHOTS
LIGHTS={'natural','low_key','hope','soft','silhouette'}
MOODS={'reflection','tension','hope','story','prayer','emphasis','neutral'}
INFOGRAPHICS={'ruler','multiply','months','referent','timeline','repeat','count'}
CAPTION_TREATMENTS={'display'}
MOTIONS={'classic','still','fade','fade_up','focus_in','weight_drop','scale_hit','soft_shake','light_sweep','word_hold','ink_reveal','mask_wipe','breath','float_in','phrase_replace'} | NEW_TEXT
PALETTES={
 'faith':dict(accent='#0D7457',light='#E6C47F',color='#103D30',dark='#081713',cream='#F4EFE4',ink='#111B16'),
 'earth':dict(accent='#A36543',light='#E8C49A',color='#64412E',dark='#17110D',cream='#F3E8D7',ink='#1A130E'),
 'night':dict(accent='#476A82',light='#C6DAE2',color='#243A48',dark='#0B141D',cream='#E8ECEC',ink='#101820'),
 'editorial':dict(accent='#8F6946',light='#F1D6AC',color='#4D3F34',dark='#131110',cream='#F4EDE3',ink='#161310'),
 'documentary':dict(accent='#6C777A',light='#E0E6E4',color='#354144',dark='#101516',cream='#E9ECEA',ink='#111719')}
THEMES=[
 ('patience','صبر ابتلا بلاء تحمل صمود شدة عسر patience suffer hardship', ['tree_storm','seed_grow','ark_storm','rock_obstacle']),
 ('hope','فرج أمل يسر خير نجاة رحمة رجاء hope mercy relief', ['tunnel_light','sunrise_hope','candle_hope','door']),
 ('guidance','هدايه هداية هدى نور طريق ضلال guidance light', ['oil_lamp','guidance_compass','two_paths','mosque_arch']),
 ('renewal','توبه توبة رجوع غفران ذنب استغفر تغيير بداية repentance forgiveness', ['footsteps_return','new_page','leaf_regrow','clear_water']),
 ('provision','رزق رزقه رزقك رزقنا زرع سعي حصاد رزقا provision harvest', ['well_water','wheat_growth','palm_dates','bird_provision']),
 ('time','وقت عمر زمن دنيا موت سنين سنوات time life years', ['candle_life','sundial','leaf_fall','sand_hourglass']),
 ('heart','قلب قلوب جبر حزن ألم حب مشاعر heart grief', ['heart_heal','heart_clean','shared_arch','candle_hope']),
 ('water','ماء بحر موج مطر نهر سفينه سفينة water sea rain', ['stream_flow','sailing_boat','rain_drought','ark_storm']),
 ('faith','دعاء صلاه صلاة ذكر تسبيح سجود prayer worship', ['prayer_beads','prayer_rug','prayer_window','mosque_arch']),
 ('stories','بئر كهف قميص قمح سفينه سفينة سلة well cave basket', ['ancient_well','ancient_cave','grain_storage','river_basket']),
]

def die(s):raise ValueError(s)
def norm(s):
    s=re.sub(r'[\u064b-\u065f\u0670\u0640]','',s.lower())
    return re.sub(r'[^\w]','',s.translate(str.maketrans('أإآىة','ااايه')))
def tokens(s):return [norm(w) for w in s.split()]
def props_catalog():
    return set()
def write(path,obj): Path(path).write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf-8')
def get_words(p,j):
    raw=json.loads((p/'words.json').read_text(encoding='utf-8'))
    status_path=p/'transcription_status.json';status=json.loads(status_path.read_text(encoding='utf-8')) if status_path.exists() else {}
    untrusted_boundaries=status.get('transcript_source')=='manual' and status.get('sentence_boundaries_untrusted',True)
    end=j['auto']['speech']/j['auto']['fps'];rows=[];last=-1
    for i,r in enumerate(raw):
        if not isinstance(r,list) or len(r)<2:die(f'Invalid word at index {i}')
        w,t=r[:2]
        if not isinstance(w,str) or not w.strip() or not isinstance(t,(int,float)) or not math.isfinite(t) or t<last or t<0 or t>=end:die(f'Invalid or nonmonotonic word {i}: {r!r}')
        # One token per word in the existing engine. No new content.
        rows.append({'i':i,'word':w.strip(),'at':round(t,3),**({'input_punctuation_untrusted':True} if untrusted_boundaries else {})})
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
        boundary=not r.get('input_punctuation_untrusted',False) and r['word'].endswith(('.', '،','؛','؟','!','?',':'))
        if i+1==n or (d>=2.25 and (gap>=.60 or boundary)) or (d>=5.6 and gap>=.12) or d>=7.5 or i-a>=22:
            out.append([a,i+1]);a=i+1
    if len(out)>1 and end-rows[out[-1][0]]['at']<1.3:
        out[-2][1]=out[-1][1];out.pop()
    # A long list of words with clustered ASR starts must not create invalid
    # scene durations. Merge only ranges; never drop/reorder words.
    merged=[]
    for a,b in out:
        if merged and rows[a]['at']-rows[merged[-1][0]]['at']<1.05:merged[-1][1]=b
        else:merged.append([a,b])
    out=merged
    return out
def analyze(p,j,rows):
    audio=audio_stats(p);end=j['auto']['speech']/j['auto']['fps'];uncertain=[]
    if (p/'word_review.json').exists():
        uncertain=json.loads((p/'word_review.json').read_text())
    phrases=[]
    for a,b in phrase_ranges(rows,end):
        phrases.append({'start':a,'end':b,'at':rows[a]['at'],'text':' '.join(r['word'] for r in rows[a:b])})
    info={'duration':end,'words':rows,'phrases':phrases,'audio':audio,'uncertain_word_indices':uncertain,
          'visual_devices':['footage full','footage card','footage cutout','b-roll','infographic','text only'],'note':'Indices zero-based; end exclusive. Preserve all source speech. Amplitude is timing evidence, not emotion.'}
    status=p/'transcription_status.json'
    if status.exists():
        from asr_consensus import digest
        st=json.loads(status.read_text(encoding='utf-8'))
        if st.get('transcript_source')=='manual':info['manual_input']={'text_authoritative':True,'sentence_boundaries_untrusted':True,'line_breaks_untrusted':True,'note':'Punctuation remains visible but is not an automatic sentence/caption break; use audio pauses and indexed semantic captionBreaks.'}
        if st.get('transcript_sha256')==digest(json.loads((p/'words.json').read_text(encoding='utf-8'))):
            info['transcription_status']=st
            r=p/st.get('report','asr/source/consensus.json')
            if r.exists():
                report=json.loads(r.read_text(encoding='utf-8'))
                info['asr_review_windows']=report.get('review_windows',[])
        else:info['transcription_warning']='Words file has changed since ASR consensus; review provenance again.'
    info['prosody']=speech_features(p,rows,end)
    info['visual_evidence']=visual_evidence(p,j)
    info['broll_catalog']=load_catalog(p)
    write(p/'visual-evidence.json',info['visual_evidence'])
    info['editorial_options']={'palettes':sorted(PALETTES),'footage':['auto','card','full','cutout'],'composites':sorted(LAYOUTS),'overlays':sorted(OVERLAYS),'speaker_shots':sorted(SPEAKER_SHOTS),'camera':sorted(SHOTS),'transitions':sorted(TRANSITIONS),'text_motion':sorted(MOTIONS)}
    info['editorial_options']['card_placements']=list(CARD_PLACEMENTS)
    info['editorial_options']['typography_styles']=list(TYPOGRAPHY_STYLES)
    write(p/'analysis.json',info);return info
def theme_for(rows):
    w=tokens(' '.join(r['word'] for r in rows))
    hits=[]
    for theme,words,props in THEMES:
        terms=tokens(words)
        score=sum(1 for x in w if any(x==q or (len(q)>=4 and x in ('ال'+q,'و'+q,'وال'+q,'ب'+q,'بال'+q)) for q in terms))
        hits.append((score,theme,props))
    return max(hits,key=lambda x:x[0])
def fallback_legacy(info,footage):
    beats=[];used={};last_prop=False
    for i,phrase in enumerate(info['phrases']):
        a,b=phrase['start'],phrase['end'];r=info['words'][a:b];score,theme,choices=theme_for(r)
        mood={'patience':'tension','hope':'hope','guidance':'reflection','renewal':'hope','faith':'prayer','stories':'story','heart':'reflection'}.get(theme,'neutral') if score else 'neutral'
        # Speaker is the anchor. Never select technology as a religious metaphor.
        choose=score>0 and i>0 and not last_prop and len(r)>=3
        if choose:
            beats.append({'start':a,'end':b,'textOnly':True,'mood':mood,'reason':'timed phrase, matching broad theme (offline heuristic)'})
        else:beats.append({'start':a,'end':b,'footage':footage,'mood':mood,'reason':'retain speaker, preserve context'})
        last_prop=choose
    return {'version':3,'mode':'offline_heuristic','palette':'faith','beats':beats}
def fallback(info,footage):
    plan=plan_v6(info,footage,theme_for)
    uncertain=set(info.get('uncertain_word_indices',[]))
    # Offline lexical cue only (not a claim of spoken stress); leave neutral
    # lines unaccented rather than guessing intent.
    for beat in plan['beats']:
        if beat.get('mood')=='neutral':continue
        for i in range(beat['start'],beat['end']):
            if i not in uncertain and theme_for([info['words'][i]])[0]>0:
                beat['emphasisWords']=[i];break
    return plan
def check_plan(plan,rows,catalog,broll=None):
    broll=broll or {}
    beats=plan.get('beats')
    if not isinstance(beats,list) or not beats:die('plan.beats must be a nonempty list')
    if 'palette' in plan and plan['palette'] not in PALETTES:die('Unknown palette')
    n=len(rows);next_=0
    for i,b in enumerate(beats):
        if not isinstance(b,dict):die(f'Beat {i}: expected object')
        a,e=b.get('start'),b.get('end')
        if type(a)!=int or type(e)!=int or a!=next_ or e<=a or e>n:die(f'Beat {i}: contiguous word ranges required; expected start {next_}')
        next_=e
        nvisual=sum(bool(b.get(k)) for k in ('footage','textOnly','broll')) or (1 if (b.get('infographic') or b.get('illustration')) else 0)
        composite=b.get('composite')
        if composite:
            if composite not in LAYOUTS or nvisual!=2 or not b.get('broll') or not b.get('footage') or b.get('textOnly'):die(f'Beat {i}: composite needs one background and speaker')
            if b['footage']!=('cutout' if composite=='speaker_cutout' else 'card'):die(f'Beat {i}: composite footage must match layout')
        elif nvisual!=1:die(f'Beat {i}: exactly one visual unless compositing')
        if b.get('broll') and b['broll'] not in broll:die(f'Beat {i}: unavailable authorized B-roll')
        if 'overlay' in b and b['overlay'] not in OVERLAYS:die(f'Beat {i}: invalid overlay')
        if 'speakerShot' in b and b['speakerShot'] not in SPEAKER_SHOTS:die(f'Beat {i}: invalid speaker shot')
        if 'cardPlacement' in b and b['cardPlacement'] not in CARD_PLACEMENTS:die(f'Beat {i}: invalid cardPlacement')
        if 'cardY' in b and (type(b['cardY']) not in (int,float) or not math.isfinite(b['cardY']) or not 0<=b['cardY']<=1920):die(f'Beat {i}: invalid cardY')
        if 'typographyStyle' in b and b['typographyStyle'] not in TYPOGRAPHY_STYLES:die(f'Beat {i}: invalid typographyStyle')
        if 'visualStyle' in b and not validate_style(b['visualStyle']):die(f'Beat {i}: invalid visualStyle')
        if b.get('visualStyle') in CUTOUT_STYLES and b.get('footage')!='cutout':die(f'Beat {i}: {b["visualStyle"]} needs footage cutout (prepare the masks with prep_footage.py --cutout)')
        if b.get('footage') and b['footage'] not in ('card','full','cutout'):die(f'Beat {i}: unsupported footage')
        if b.get('prop'):die(f'Beat {i}: v11 draws no 3D props; use footage, B-roll, an infographic or a card')
        for k,choices in [('mood',MOODS),('camera',SHOTS),('lighting',LIGHTS),('textMotion',MOTIONS)]:
            if k in b and b[k] not in choices:die(f'Beat {i}: invalid {k}')
        tr=b.get('transition')
        if tr is not None and tr not in TRANSITIONS:die(f'Beat {i}: invalid transition')
        for k in ('focusWord','cueWord'):
            if k in b and (type(b[k])!=int or not a<=b[k]<e):die(f'Beat {i}: invalid {k}')
        for k in ('captionBreaks','emphasisWords'):
            if k in b and (not isinstance(b[k],list) or any(type(x)!=int or not a<=x<e for x in b[k]) or len(set(b[k]))!=len(b[k])):die(f'Beat {i}: invalid {k}')
        if 'transitionBias' in b and b['transitionBias'] not in ('lead','carry','balanced'):die(f'Beat {i}: invalid transitionBias')
        if 'transitionDirection' in b and b['transitionDirection'] not in ('left','right'):die(f'Beat {i}: invalid transitionDirection')
        if 'transitionDuration' in b and (not isinstance(b['transitionDuration'],(int,float)) or not 0<=b['transitionDuration']<=1.2):die(f'Beat {i}: invalid transitionDuration')
        for m in b.get('cameraMoves',[]):
            if type(m.get('word'))!=int or not a<=m['word']<e or m.get('to') not in SHOTS:die(f'Beat {i}: invalid cameraMoves')
        forbidden={'lines','at','cues','opts','custom','duration','speed','text','audio','keep','source'}
        if b.keys() & forbidden:die(f'Beat {i}: supply indexed decisions only, not {b.keys()&forbidden}')
    if next_!=n:die('Plan does not include every speech word')
    return beats
def encode(r):return r['word'].replace('@','＠').replace('_','＿').replace(' ','_')+'@'+str(r['at'])
def captions(rows,a,b,beat,pauses=(),scene_end=None):
    from typography import caption_lines
    return caption_lines(rows,a,b,beat,encode,pauses,scene_end)
def compile_plan(p,j,rows,plan,footage):
    # The voice measurements behind the emphasis rule; absent, the compiler records
    # zero energy and the caption-rule check says so.
    import typography as _typo
    _typo.load_prosody(p)
    A=j['auto'];F=A['fps'];end=A['speech']/F
    if len(A['segs'])!=1 or A['segs'][0]!=[0,A['speech'],0] or abs(A['speech']-A['frames'])>2:
        die('V3 autonomous mode preserves full speech. Reinitialize project with no --keep cuts (old manually edited projects still render).')
    v6=plan.get('version',3)>=6 or any(any(k in b for k in ('broll','composite','overlay','speakerShot')) for b in plan.get('beats',[]))
    broll=load_catalog(p);j['brollAssets']=broll
    evidence=visual_evidence(p,j) if v6 else {}
    if v6:write(p/'visual-evidence.json',evidence)
    beats=check_plan(plan,rows,props_catalog(),broll);scenes=[];decisions=[];pauses=audio_stats(p).get('pauses',[])
    previous=None;card_count=0;previous_style=None;style_decisions=[]
    for i,b in enumerate(beats):
        a,e=b['start'],b['end'];at=0 if i==0 else max(rows[a-1]['at']+.035,rows[a]['at']-.07)
        next_t=(max(rows[e-1]['at']+.035,rows[e]['at']-.07) if e<len(rows) else A['speech']/F+A.get('tail',0))
        if next_t-at<.90:die(f'Beat {i} shorter than 0.9s; merge with neighbour')
        mood=b.get('mood','neutral');prop=b.get('prop');source=b.get('footage')
        # Source safety can be enforced by the user's host-AI visual inspection.
        if source and footage=='card':source='card'
        elif source and footage=='auto':
            limit,why=safe_mode(evidence,at,next_t,'auto')
            if source=='cutout' or source=='full' and limit=='card':source=limit
        elif source=='cutout' and footage!='cutout':source=footage
        composite=b.get('composite')
        if composite and source!='cutout':composite='speaker_card';source='card'
        # All new cutout requests must have prepared masks. QC may downgrade
        # to card, and the host always reviews the actual cutout preview.
        if v6 and source=='cutout' and footage!='cutout':source='card';composite='speaker_card' if composite else None
        transition=b.get('transition')
        if i==0:transition='hard_cut'
        elif not transition:
            if mood=='hope' and prop and previous and previous.get('prop')!=prop:transition='light_reveal'
            elif mood in ('prayer','reflection') and prop and previous and previous.get('prop'):transition='soft_dissolve'
            else:transition='hard_cut'
        style_info=classify_style(' '.join(r['word'] for r in rows[a:e]),mood,b.get('pacing'),b.get('purpose','narrative'),i,previous_style)
        visual_style=b.get('visualStyle') or style_info['style']
        if not validate_style(visual_style):die(f'Beat {i}: unsupported visualStyle {visual_style}')
        if b.get('visualStyle'):style_info={**style_info,'reason':'explicit host semantic Director selection; '+style_info['reason']}
        previous_style=visual_style
        s={'at':round(at,3),'bg':'cream' if visual_style in PAGE_STYLES else 'dark','transition':{'type':transition},'lines':captions(rows,a,e,b,pauses,next_t),
           'visualStyle':visual_style,
           'textMotion':b.get('textMotion','fade' if mood in ('prayer','reflection') else 'focus_in')}
        # Host can author a different style for a beat. Otherwise vary the voice
        # deterministically, maintaining one visual style throughout each scene.
        choices=('quiet','cinematic') if mood in ('prayer','reflection') else ('statement','cinematic') if mood in ('emphasis','tension') else ('cinematic','editorial')
        s['typographyStyle']=b.get('typographyStyle') or choices[i%2]
        if 'transitionDuration' in b:s['transition']['duration']=b['transitionDuration']
        if 'transitionBias' in b:s['transition']['before']={'lead':.67,'carry':.20,'balanced':.50}[b['transitionBias']]
        if 'transitionDirection' in b:s['transition']['direction']=b['transitionDirection']
        if b.get('broll'):s['broll']=b['broll']
        if b.get('overlay'):s['overlay']=b['overlay']

        if visual_style in CUTOUT_STYLES:
            # The disc sits below the caption band; both numbers come from the
            # style, not from the footage, so every portrait scene composes alike.
            s['headTop']=PORTRAIT_HEAD_TOP
            s['captionZone']=portrait_zone()
        if source:
            if 'cardPlacement' in b:s['cardPlacement']=b['cardPlacement']
            if 'cardY' in b:s['cardY']=b['cardY']
            shot=b.get('speakerShot','closer' if mood=='emphasis' and source=='full' else 'locked')
            s.update(footage=source,speakerShot=shot,punch=False)
            if source=='full':
                # Normalized face boxes from the nearby prepared source samples.
                near=[x for x in evidence.get('samples',[]) if x.get('face') and at-2<=x['at']<=next_t+2]
                if near:s['captionFaces']=[x['face'] for x in near]
        if composite:
            s['composite']=composite
        if b.get('captionTreatment'):
            if b['captionTreatment'] not in CAPTION_TREATMENTS:die(f'Beat {i}: unknown captionTreatment {b["captionTreatment"]}')
            s['captionTreatment']=b['captionTreatment']
        if b.get('visualStyle')=='illustration' or 'illustration' in b:
            ill=b.get('illustration')
            if not isinstance(ill,dict):die(f'Beat {i}: illustration must be an object')
            symbols=('threshold','door_ajar','window_bars','window_rain','lamp','stone','mark','scale','wall','weight','crack')
            if ill.get('symbol') not in symbols:die(f'Beat {i}: illustration symbol must be one of {", ".join(symbols)}')
            if 'figure' in ill:die(f'Beat {i}: the illustration style draws symbols, not characters')
            s['illustration']=ill
            # A lit drawn page needs the caption ink that belongs on a light page.
            if ill.get('mood')=='light':s['bg']='cream'
        if b.get('infographic'):
            if b['infographic'] not in INFOGRAPHICS:die(f'Beat {i}: unknown infographic composition {b["infographic"]}')
            if 'composition' in b:
                c=b['composition']
                if not isinstance(c,dict):die(f'Beat {i}: composition must be an object')
                if b['infographic']=='timeline':
                    gs=c.get('groups')
                    if not isinstance(gs,list) or len(gs)!=2 or any(not isinstance(x,dict) or type(x.get('count'))!=int or x['count']<1 or x['count']>40 for x in gs):die(f'Beat {i}: timeline needs two groups with a count of 1..40')
                if b['infographic']=='count' and (type(c.get('count'))!=int or not 1<=c['count']<=40):die(f'Beat {i}: count needs an integer 1..40')
                if b['infographic']=='repeat' and not (c.get('phrase') or c.get('qualifier')):die(f'Beat {i}: repeat needs a phrase or a qualifier')
            s['infographic']=b['infographic']
            if 'composition' in b:s['composition']=b['composition']

        elif not prop and not source:s['textMotion']='fade'
        scenes.append(s);decision={'scene':i+1,'at':s['at'],'range':[a,e],'visual':prop or b.get('broll') or source or 'text','transition':transition,'mood':mood,'reason':str(b.get('reason','editorial choice'))[:240],'pacing':b.get('pacing'),'visualStyle':visual_style,'styleReason':style_info['reason'],'styleScores':style_info['scores']};decisions.append(decision);style_decisions.append({'scene':i+1,'style':visual_style,'reason':style_info['reason'],'scores':style_info['scores']});previous=s
    if not j.get('palette'):
        j['palette']=PALETTES.get(plan.get('palette'),PALETTES['faith']);j['paletteMode']='auto_scene'
    else:j.setdefault('paletteMode','brand')
    # Speaker/caption-only beats inherit their neighboring world grade for
    # continuity; no forced symbolic association with each spoken word.
    last_grade=next((s['grade'] for s in scenes if 'grade' in s),'forest')
    for s in scenes:
        if 'grade' in s:last_grade=s['grade']
        else:s['grade']=last_grade
    j['calm']=True;j['quality3d']='cinematic';j['visualStyle']='cinematic_world';j['visualDirection']={'version':10,'revision':'10.2','styles':sorted(STYLES),'decisions':style_decisions,'selection':'semantic_signals_plus_host_plan'};j['editing']={'version':7,'mode':plan.get('mode','host_ai'),'preserveSpeech':True,'audio':'voice_only','sourceTime':True}
    j['typography']={'version':9,'mode':'adaptive'}
    j['scenes']=scenes
    # Fail closed on the two things the documented pipeline promises and a silent
    # compile would otherwise drop: the emphasised word group and the brand logo.
    # The emphasis must be measurably different from its own line, and two
    # neighbouring scenes may not carry the same treatment.
    EMPH_SIG={'emph_size':(330,'Cairo','ink'),'emph_font':(330,'Ruqaa','ink'),'emph_colour':(235,'Cairo','accent')}
    BASE_SIG=(165,'Cairo','ink');prev_emph=None
    for i,b in enumerate(beats):
        keys=list(b.get('emphasisWords') or [])+([b['focusWord']] if 'focusWord' in b else [])
        if not keys:die(f'Beat {i}: every scene needs one emphasised word group; it becomes the display line')

        em=[l for l in scenes[i].get('lines',[]) if str(l.get('role','')).startswith('emph')]
        if not em:die(f'Beat {i}: emphasisWords {keys} produced no emphasis line')
        role=em[0]['role']
        if role not in EMPH_SIG:die(f'Beat {i}: unknown emphasis treatment {role}')
        if EMPH_SIG[role]==BASE_SIG:die(f'Beat {i}: emphasis {role} is identical to the normal line; it would not read as emphasis')
        if role==prev_emph:die(f'Beat {i}: two scenes in a row use the same emphasis treatment ({role}); vary it')
        prev_emph=role
    if not (Path(p)/'logo_dark.png').exists():
        print('!'*76)
        print('!! NO BRAND LOGO: this project has no logo_dark.png, so the reel renders with no mark.')
        print('!! Run the brand step before rendering:')
        print(f'!!   python3 scripts/brand.py {p} --logo LOGO.png --colors "#RRGGBB,#RRGGBB"')
        print('!'*76)
        if os.environ.get('REELKIT_REQUIRE_BRAND')=='1':
            die('REELKIT_REQUIRE_BRAND=1 and the project has no logo; run scripts/brand.py --logo first')
    if v6:
        quality=qc_scenes(p,j,rows,decisions);write(p/'director-qc.json',quality)
    meta=cutout_meta(p)
    for i,s in enumerate(scenes):
        if s.get('visualStyle') in CUTOUT_STYLES and s.get('footage')=='cutout':
            colour=cutout_colour(p,round(s['at']*A['fps']))
            if colour is False:die(f'Scene {i+1}: {s["visualStyle"]} shows the real speaker in colour; re-run prep_footage.py PROJECT --cutout --color --clean')
            if not meta.get('clean'):die(f'Scene {i+1}: {s["visualStyle"]} needs a cleaned cut-out (solid mask, smooth edge, no detached pieces); re-run prep_footage.py PROJECT --cutout --color --clean')
    # Assign positions after visual QC, including card downgrades. Old V9
    # project.json without a position retains the original bottom default.
    for scene,decision in zip(scenes,decisions):
        if scene.get('footage')=='card':
            scene.setdefault('cardPlacement',('bottom','top')[card_count%2]);card_count+=1
            decision['cardPlacement']=scene['cardPlacement']
            if 'cardY' in scene:decision['cardY']=scene['cardY']
        decision['typographyStyle']=scene['typographyStyle']
    first=scenes[0]
    idx=scenes.index(first);a,e=beats[idx]['start'],beats[idx]['end']
    excerpt=' '.join(r['word'] for r in rows[a:min(e,a+4)])
    j['cover']={'at':first['at'],'bg':'dark','lines':[{'t':excerpt.replace('@','＠'),'role':'accent'}],'footage':first.get('footage','card')}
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
    r={'mode':j.get('editing',{}).get('mode'),'scenes':len(sc),'words':len(expected),'caption_words':len(actual),'full_source':A['segs']==[[0,A['speech'],0]],'visual_styles':{},'issues':issues}
    if j.get('editing',{}).get('version',0)>=6:
        available=load_catalog(p)
        for i,s in enumerate(sc):
            mode=s.get('composite');bg_count=sum(bool(s.get(k)) for k in ('broll',))
            if mode and (mode not in LAYOUTS or bg_count!=1 or s.get('footage')!=('cutout' if mode=='speaker_cutout' else 'card')):issues.append(f'Scene {i+1}: invalid composite')
            if not mode and bg_count+bool(s.get('footage'))>1:issues.append(f'Scene {i+1}: invalid layer count')
            if s.get('broll') and s['broll'] not in available:issues.append(f'Scene {i+1}: missing B-roll')
            if s.get('overlay') and s['overlay'] not in OVERLAYS:issues.append(f'Scene {i+1}: unknown overlay')
            style=s.get('visualStyle','footage')
            if not validate_style(style):issues.append(f'Scene {i+1}: unknown visual style {style}')
            elif style in CUTOUT_STYLES and s.get('footage')!='cutout':issues.append(f'Scene {i+1}: {style} needs the prepared cutout, not {s.get("footage") or "another source"}')
            else:r['visual_styles'][style]=r['visual_styles'].get(style,0)+1
    r.update({'visual_direction_version':10,'style_audit':'passed' if not issues else 'failed'})
    write(p/'director-audit.json',r);print(json.dumps(r,ensure_ascii=False));return not issues
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('project');a.add_argument('command',choices=['analyze','compile','audit']);a.add_argument('--plan');a.add_argument('--footage',choices=['auto','card','full','cutout'],default='auto');a=a.parse_args()
    p=Path(a.project).resolve()
    from pipeline_guard import require_policy
    require_policy(p)
    j=load(str(p));rows=get_words(p,j)
    if a.command=='audit':
        ok=audit(p,j,rows)
        if ok:
            from pipeline_guard import record,sha
            record(p,'director_audit',audit_sha256=sha(p/'director-audit.json'),issues=0)
        return 0 if ok else 1
    if a.command=='compile':
        from pipeline_guard import invalidate
        invalidate(p)
    info=analyze(p,j,rows)
    if a.command=='analyze':print('Analysis:',p/'analysis.json',len(rows),'words',len(info['phrases']),'suggested phrase ranges');return 0
    plan=json.loads(Path(a.plan).read_text()) if a.plan else fallback(info,a.footage)
    if a.plan:plan['mode']='host_ai';plan.setdefault('version',6)
    sc=compile_plan(p,j,rows,plan,a.footage);write(p/'director-plan-used.json',plan)
    print('Compiled',len(sc),'scenes from',plan['mode'],'. Full speech unchanged.')
    if not audit(p,j,rows):return 1
    from pipeline_guard import write_director_proof,record,sha
    write_director_proof(p,j,p/'director-plan-used.json')
    record(p,'director_audit',audit_sha256=sha(p/'director-audit.json'),issues=0)
    return 0
if __name__=='__main__':
    try:sys.exit(main())
    except (ValueError,KeyError,TypeError,FileNotFoundError,RuntimeError) as e:sys.exit('Director: '+str(e))
