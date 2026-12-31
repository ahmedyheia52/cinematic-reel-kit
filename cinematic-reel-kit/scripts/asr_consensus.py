"""Deterministic, conservative Arabic-aware ASR consensus. Standard library only.

Engine independence is an explicit family field, not the number of decode passes.
The primary stream is the backbone; no silent deletion or guessed insertion.
A consensus is evidence, never verification of speech or sacred quotations.
"""
from __future__ import annotations
import re, math, unicodedata, hashlib, json
from functools import lru_cache
from difflib import SequenceMatcher
from statistics import median

def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()

def key(text):
    # Preserve letters (including alef/hamza, ta marbuta), digits, and negation.
    # Ignore Arabic decorative diacritics and punctuation only while comparing.
    text=unicodedata.normalize('NFKC',str(text)).casefold()
    return ''.join(c for c in text if c!='ـ' and unicodedata.category(c)[0] in 'LN')

def fuzzy_key(text):
    return key(text).translate(str.maketrans('أإآٱى','ااااي'))

@lru_cache(maxsize=32768)
def similarity(a,b):
    if a==b:return 1.
    a,b=fuzzy_key(a),fuzzy_key(b)
    return SequenceMatcher(None,a,b,autojunk=False).ratio() if a and b else 0.

def phrase(ws):
    return ' '.join(w['word'] for w in ws)

def phrasekey(ws):
    return ''.join(key(w['word']) for w in ws)

def finite(x):return isinstance(x,(float,int)) and not isinstance(x,bool) and math.isfinite(x)

def sanitize(words,duration):
    """Validate times, split multiword segments explicitly, preserve order.
    A punctuation-only token is attached to its prior token if possible.
    Reject bad external timestamps instead of sorting speech into a different order.
    """
    out=[];last=-1.
    for r in words:
        if not isinstance(r,dict):raise ValueError('Expected word record')
        t=r.get('start');e=r.get('end',t);raw=r.get('word')
        if not isinstance(raw,str) or not finite(t) or not finite(e) or t<-.02 or t>duration+.10 or e<t-.02 or e>duration+.5:raise ValueError('Invalid ASR token/time: '+str(r)[:160])
        t=max(0.,min(float(t),max(0.,duration-.001)));e=min(max(t,float(e)),duration)
        if t<last-.10:raise ValueError('Nonmonotonic ASR word stream')
        t=max(t,last);e=max(t,e);c=r.get('confidence')
        if not finite(c) or not 0<=c<=1:c=None
        tokens=raw.strip().split()
        if not tokens:continue
        weights=[max(1,len(key(w))) for w in tokens];length=sum(weights);elapsed=0
        for token,weight in zip(tokens,weights):
            u=t+(e-t)*elapsed/length;v=t+(e-t)*(elapsed+weight)/length;elapsed+=weight
            if not key(token):
                if out:out[-1]['word']+=token
                continue
            out.append({'word':token,'start':u,'end':v,'confidence':c,'timing':'estimated' if len(tokens)>1 or 'end' not in r or r.get('timing')=='estimated' else 'word'})
            last=u
    return out

def aligned(primary,other,timed=True):
    """Monotone weighted edit alignment. Supports Arabic split/join of 2–3 words.
    A repeated word far away in time cannot steal an earlier occurrence.
    Returns intervals (a0,a1,b0,b1), including gaps.
    """
    n,m=len(primary),len(other)
    if (n+1)*(m+1)>3_000_000:raise ValueError('Transcript too long for one pass; split on source-time boundaries first')
    ak=[key(w['word']) for w in primary];bk=[key(w['word']) for w in other]
    dp=[[math.inf]*(m+1) for _ in range(n+1)];prev=[[None]*(m+1) for _ in range(n+1)];dp[0][0]=0.
    def advance(i,j,di,dj,cost):
        v=dp[i][j]+cost;x,y=i+di,j+dj
        if v<dp[x][y]-1e-9:dp[x][y]=v;prev[x][y]=(di,dj)
    def tp(i,j,di,dj):
        if not timed:return 0.
        a=(primary[i]['start']+primary[i+di-1]['end'])/2;b=(other[j]['start']+other[j+dj-1]['end'])/2
        d=abs(a-b)
        return min(3.,max(0.,d-.12)*.85)
    for i in range(n+1):
        for j in range(m+1):
            if not math.isfinite(dp[i][j]):continue
            if i<n and j<m:
                sim=similarity(ak[i],bk[j]);p=tp(i,j,1,1)
                cost=(0. if ak[i]==bk[j] else .34 if sim==1 else 1.48-.90*sim)+p
                advance(i,j,1,1,cost)
                for di,dj in ((1,2),(2,1),(1,3),(3,1)):
                    if i+di<=n and j+dj<=m and ''.join(ak[i:i+di])==''.join(bk[j:j+dj]):
                        advance(i,j,di,dj,.20+tp(i,j,di,dj))
            if i<n:advance(i,j,1,0,.91)
            if j<m:advance(i,j,0,1,.91)
    i,j=n,m;result=[]
    while i or j:
        di,dj=prev[i][j];result.append((i-di,i,j-dj,j));i-=di;j-=dj
    return result[::-1]

def _low(result,words):
    # Engine scores have different calibration. Thresholds used only as
    # conservative review hints, never to compare scores between engines.
    threshold=.55 if result['family']=='whisper' else .65 if result['family']=='vosk' else .5
    return any(w['confidence'] is not None and w['confidence']<threshold for w in words)

def _span(candidates,default):
    a=[w['start'] for _,ws in candidates for w in ws];b=[w['end'] for _,ws in candidates for w in ws]
    return (min(a),max(b)) if a else default

def reconcile(results,duration):
    available=[r for r in results if r.get('status')=='ok' and r.get('words')]
    if not available:raise ValueError('No engine returned usable words')
    if len({r['id'] for r in available})!=len(available):raise ValueError('Duplicate engine id')
    root=available[0];base=root['words'];n=len(base);maps={r['id']:aligned(base,r['words']) for r in available[1:]}
    # Combine multi-token alignments before comparing phrases.
    joined=set()
    for seq in maps.values():
        for a,b,c,d in seq:
            joined.update(range(a+1,b))
    groups=[];start=0
    for i in range(1,n+1):
        if i not in joined:groups.append((start,i));start=i
    out=[];decisions=[];review=set()
    def decide(candidates,anchor,gap=False):
        nonlocal out
        why=set()
        # Each engine FAMILY casts at most one vote. If two decoding passes
        # from that family disagree, neither counts as independent agreement.
        byfam={}
        for r,ws in candidates:
            byfam.setdefault(r['family'],set()).add(phrasekey(ws))
        votes={}
        for family,keys in byfam.items():
            if len(keys)==1:
                value=next(iter(keys))
                if value:votes.setdefault(value,set()).add(family)
            else:why.add('family_conflict')
        primary=next(((r,ws) for r,ws in candidates if r['id']==root['id']),(root,[]))
        rootkey=phrasekey(primary[1]);support=len(votes.get(rootkey,set()))
        # Empty output never wins. A candidate can replace a primary only
        # with >=2 distinct model families, more support than primary, and
        # a temporal span overlapping the primary. All changes are reviewed.
        ranked=sorted(votes,key=lambda k:(-len(votes[k]),k!=rootkey,k))
        winner=rootkey
        if ranked:
            best=ranked[0];others=[k for k in ranked if len(votes[k])==len(votes[best])]
            if len(others)==1 and best!=rootkey and len(votes[best])>=2 and len(votes[best])>support:
                pair=next((ws for _,ws in candidates if phrasekey(ws)==best),[])
                s,e=pair[0]['start'],pair[-1]['end']
                if gap:
                    # Restrict insertions to the exact gap and not a duplicate
                    # over either adjacent anchor word.
                    inside=s>=anchor[0]-.10 and e<=anchor[1]+.10 and e>s
                else:
                    inside=s<anchor[1]+.22 and e>anchor[0]-.22
                if inside:winner=best;why.add('majority_insertion' if gap else 'majority_replacement')
        chosen=primary if winner==rootkey else next(x for x in candidates if phrasekey(x[1])==winner)
        agrees=[(r,ws) for r,ws in candidates if ws and phrasekey(ws)==winner]
        family_support=sorted(votes.get(winner,set()))
        if len(byfam)<2:why.add('single_engine_family')
        if len(family_support)<2:why.add('unconfirmed_word')
        if len({phrasekey(ws) for _,ws in candidates})>1:why.add('engine_disagreement')
        if gap:why.add('extra_word_candidate')
        if chosen[1] and _low(*chosen):why.add('low_confidence')
        if chosen[1] and any(w['timing']!='word' for w in chosen[1]):why.add('estimated_timing')
        if chosen[1] and any(len(ws)!=len(chosen[1]) for _,ws in agrees):why.add('split_join')
        if len({phrase(ws) for _,ws in agrees})>1:why.add('surface_variant')
        selected=[]
        for i,w in enumerate(chosen[1]):
            w=dict(w);matches=[]
            for r,ws in agrees:
                if len(ws)==len(chosen[1]) and key(ws[i]['word'])==key(w['word']) and ws[i]['timing']=='word':
                    matches.append((r,ws[i]))
            if matches:
                ss=[z['start'] for _,z in matches];ee=[z['end'] for _,z in matches]
                if max(ss)-min(ss)>.35 or max(ee)-min(ee)>.55:why.add('timing_disagreement')
                else:
                    # One timing estimate per family prevents a third Whisper
                    # decode from dominating a second, independent engine.
                    times={}
                    for r,z in matches:times.setdefault(r['family'],[]).append(z)
                    starts=[median([x['start'] for x in v]) for v in times.values()]
                    ends=[median([x['end'] for x in v]) for v in times.values()]
                    w['start']=median(starts);w['end']=median(ends)
            selected.append(w)
        a=len(out)
        for w in selected:
            # monotone absolute source time; never move words past video length.
            t=max(out[-1]['start'] if out else 0.,min(w['start'],max(0.,duration-.001)))
            if abs(t-w['start'])>.015:why.add('timing_adjusted')
            w['start']=t;w['end']=max(t,min(w['end'],duration));out.append(w)
        b=len(out)
        if why:
            if a==b:review.add(max(0,a-1))
            else:review.update(range(a,b))
        s,e=_span(candidates,anchor)
        decisions.append({'id':f'd{len(decisions)+1:04d}','start':round(max(0.,s),3),'end':round(min(duration,max(s,e)),3),
                          'output_words':[a,b],'selected':phrase(selected),'selected_engine':chosen[0]['id'] if selected else None,
                          'support_families':family_support,'review':bool(why),'reasons':sorted(why),
                          'candidates':[{'engine':r['id'],'family':r['family'],'text':phrase(ws),'words':ws} for r,ws in candidates]})
    def gap_at(pos):
        candidates=[(root,[])]
        for r in available[1:]:
            ws=[w for a,b,c,d in maps[r['id']] if a==b==pos for w in r['words'][c:d]]
            candidates.append((r,ws))
        if any(ws for _,ws in candidates):
            a=base[pos-1]['end'] if pos else 0.;b=base[pos]['start'] if pos<n else duration
            decide(candidates,(min(a,b),max(a,b)),True)
    for a,b in groups:
        gap_at(a)
        candidates=[(root,base[a:b])]
        for r in available[1:]:
            ws=[w for i,j,c,d in maps[r['id']] if (i<j and i>=a and j<=b) or (i==j and a<i<b) for w in r['words'][c:d]]
            candidates.append((r,ws))
        decide(candidates,(base[a]['start'],base[b-1]['end']))
    gap_at(n)
    if not out:raise ValueError('No selected words')
    rows=[];last=0.
    # Floor to milliseconds: rounding at the final video frame may produce
    # a time equal to the end, which the existing director forbids.
    latest=max(0.,math.floor((duration-1e-6)*1000)/1000)
    for w in out:
        t=min(latest,max(last,round(w['start'],3)));rows.append([w['word'],t]);last=t
    for d in decisions:
        if d['review'] and d['output_words'][0]==d['output_words'][1]:
            review.add(min(len(rows)-1,d['output_words'][0]))
    return {'version':1,'primary_engine':root['id'],'engine_families':sorted({r['family'] for r in available}),
            'duration':duration,'words':rows,'word_review':sorted(i for i in review if 0<=i<len(rows)),
            'decisions':decisions,'transcript_sha256':digest(rows),'verified':False}

def review_windows(report,pad=.65,merge_gap=.40,max_span=12.):
    windows=[]
    for d in sorted((x for x in report['decisions'] if x['review']),key=lambda x:x['start']):
        s=max(0.,d['start']-pad);e=min(report['duration'],max(d['end'],d['start']+.15)+pad)
        if windows and s<=windows[-1]['end']+merge_gap and max(e,windows[-1]['end'])-windows[-1]['start']<=max_span:
            w=windows[-1];w['end']=max(w['end'],e);w['decisions'].append(d['id'])
        else:windows.append({'start':s,'end':e,'decisions':[d['id']]})
    for i,w in enumerate(windows):
        w.update(id=f'w{i+1:03d}',start=round(w['start'],3),end=round(w['end'],3))
    return windows

def rewrite_exact(rows,corrected,duration):
    """Map externally reviewed exact text onto existing timing evidence.
    New/changed words get estimated timings and explicit review flags.
    This is NOT acoustic forced alignment.
    """
    if not rows or not corrected:raise ValueError('Both original timing and exact text required')
    old=[{'word':w,'start':float(t),'end':float(rows[i+1][1]) if i+1<len(rows) else min(duration,float(t)+.35)} for i,(w,t) in enumerate(rows)]
    new=[{'word':w,'start':0.,'end':0.} for w in corrected]
    # Alignment has no acoustic timestamps on the supplied text.
    mapping=aligned(old,new,timed=False);times=[None]*len(new);uncertain=set()
    for a,b,c,d in mapping:
        if c==d:continue
        if a<b:
            s,e=old[a]['start'],old[b-1]['end']
            e=max(s,e)
            for k in range(c,d):
                times[k]=s+(e-s)*(k-c)/max(1,d-c)
                if b-a!=d-c or key(old[a+k-c]['word'])!=key(new[k]['word']):uncertain.add(k)
        else:uncertain.update(range(c,d))
    for i,t in enumerate(times):
        if t is not None:continue
        l=next((k for k in range(i-1,-1,-1) if times[k] is not None),None)
        r=next((k for k in range(i+1,len(times)) if times[k] is not None),None)
        a=times[l] if l is not None else max(0.,times[r]-(r-i)*.18) if r is not None else 0.
        b=times[r] if r is not None else min(duration-.001,a+max(1,len(times)-i)*.18)
        times[i]=a+(b-a)*((i-l)/(r-l) if l is not None and r is not None else .5)
    result=[];last=0.;latest=max(0.,math.floor((duration-1e-6)*1000)/1000)
    for i,(word,t) in enumerate(zip(corrected,times)):
        t=min(latest,max(last,round(t,3)));result.append([word,t]);last=t
    return result,sorted(uncertain)

def apply_audio_review(report,plan):
    """Apply explicit host listening decisions to the exact consensus snapshot.
    A review plan is an attestation by its author, not acoustic verification
    performed by this program. Keep original candidates, evidence and uncertainty.
    """
    if plan.get('source_sha256')!=report.get('source_sha256') or plan.get('transcript_sha256')!=digest(report['words']):
        raise ValueError('Review plan does not match current audio/transcript')
    actions=plan.get('decisions')
    if not isinstance(actions,list) or not actions:raise ValueError('Review plan needs at least one decision')
    byid={d['id']:d for d in report['decisions']};edits={}
    for action in actions:
        id=action.get('id')
        if id not in byid or id in edits:raise ValueError('Unknown or duplicate review decision')
        if action.get('evidence') not in ('audio_listened','user_exact_text','visible_source_caption'):
            raise ValueError('Review needs actual evidence, not another model vote')
        if not isinstance(action.get('text'),str):raise ValueError('Review needs exact text (empty only for confirmed omission)')
        edits[id]=action
    duration=report['duration'];rows=[];review=set();decisions=[]
    latest=max(0.,math.floor((duration-1e-6)*1000)/1000)
    for d in report['decisions']:
        d=dict(d);a,b=d['output_words'];old=report['words'][a:b];action=edits.get(d['id']);start=len(rows)
        chunk=old
        if action:
            tokens=action['text'].split()
            provided=action.get('starts')
            if provided is not None:
                if action['evidence']!='audio_listened' or not isinstance(provided,list) or len(tokens)!=len(provided):raise ValueError('Explicit starts require listening and one time per word')
                lo=max(0.,d['start']-.30);hi=min(duration,d['end']+.30)
                if any(not finite(t) or not lo<=t<hi for t in provided) or provided!=sorted(provided):raise ValueError('Review starts out of evidence span or nonmonotonic')
                chunk=[[w,round(t,3)] for w,t in zip(tokens,provided)]
            elif len(tokens)==len(old) and all(key(w)==key(x[0]) for w,x in zip(tokens,old)):
                chunk=[[w,x[1]] for w,x in zip(tokens,old)]
            else:
                lo,hi=d['start'],max(d['start'],d['end'])
                chunk=[[w,round(lo+(hi-lo)*i/max(1,len(tokens)),3)] for i,w in enumerate(tokens)]
            d['review_attestation']={'evidence':action['evidence'],'text':action['text'],'explicit_starts':provided is not None}
            # Text/visible captions may establish wording, but do not establish
            # acoustic timing. For actual listening, retain timing warnings
            # unless the reviewer supplied measured source starts.
            timing={'estimated_timing','timing_disagreement','timing_adjusted','split_join'}&set(d.get('reasons',[]))
            changed=chunk!=old
            d['reasons']=[] if action['evidence']=='audio_listened' else ['wording_not_checked_by_listening']
            if provided is None and (timing or changed and [key(x[0]) for x in chunk]!=[key(x[0]) for x in old]):d['reasons'].append('timing_needs_audio_check')
            d['review']=bool(d['reasons']);d['selected']=' '.join(x[0] for x in chunk)
        for word,t in chunk:
            bounded=min(latest,max(rows[-1][1] if rows else 0.,t))
            if abs(bounded-t)>.015:
                d['review']=True;d['reasons']=sorted(set(d['reasons']+['timing_adjusted']))
            rows.append([word,bounded])
        d['output_words']=[start,len(rows)]
        if d['review']:review.update(range(start,len(rows)) if len(rows)>start else [max(0,start-1),start])
        decisions.append(d)
    if not rows:raise ValueError('Review cannot remove the whole transcript')
    return {**report,'words':rows,'decisions':decisions,'word_review':sorted(i for i in review if 0<=i<len(rows)),
            'transcript_sha256':digest(rows),'mode':'audio_review_attested','verified':False,
            'reviewed_decisions':sum('review_attestation' in d for d in decisions)}
