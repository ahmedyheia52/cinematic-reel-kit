"""V9.1 manual spoken-text input. Text is authoritative; acoustic timing is not.

No sentence boundaries or timestamps are required. The only accepted published
word timings are returned by the local Whisper forced aligner and pass structural
checks. A host-only --review-plan can resolve flagged words after actual listening. An optional single Whisper decode supplies *timing seeds* only; its wording
is never copied into the transcript. Unresolved alignment is a hard failure.
"""
from __future__ import annotations
import argparse, hashlib, json, math, os, re, sys, unicodedata, wave
from pathlib import Path
from asr_consensus import aligned, digest, fuzzy_key, key, rewrite_exact, sanitize, similarity

REVISION='v9.1-manual-alignment-1'

def read(path): return json.loads(Path(path).read_text(encoding='utf-8'))
def write(path,value):
    from render_cache import atomic_json
    atomic_json(Path(path),value)
def sha(path):
    h=hashlib.sha256()
    with open(path,'rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return h.hexdigest()
def lexical(s): return any(unicodedata.category(c)[0] in 'LN' for c in s)

def tokenize(text):
    """Whitespace is not a sentence contract. Preserve punctuation and spelling.

    Standalone punctuation is attached to its adjacent spoken token, preserving
    the mark (and its separating space) without inventing an acoustic word.
    """
    if not isinstance(text,str) or not text.strip(): raise ValueError('Manual transcript is empty')
    if '\x00' in text: raise ValueError('NUL is not valid transcript text')
    out=[];pending=[]
    for token in re.findall(r'\S+',text):
        if lexical(token):
            out.append((' '.join(pending)+' ' if pending else '')+token);pending=[]
        elif all(unicodedata.category(c) in ('Ps','Pi') or c in '«“‘([{' for c in token):pending.append(token)
        elif out:out[-1]+=' '+token
        else:pending.append(token)
    if pending or not out: raise ValueError('Manual transcript has no spoken words')
    return out

def seed_reference(words,reference,duration):
    """Reference ASR is evidence for a time map, never the output wording."""
    if not reference:return None,{'matched':0,'coverage':0.,'reason':'no_acoustic_reference'}
    reference=sanitize(reference,duration)
    if not reference:return None,{'matched':0,'coverage':0.,'reason':'empty_acoustic_reference'}
    base=[[w['word'],w['start']] for w in reference]
    seeds,uncertain=rewrite_exact(base,words,duration)
    left=[{'word':w,'start':0.,'end':0.} for w in words]
    ops=aligned(left,reference,timed=False);matched=set();mapping=[]
    for a,b,c,d in ops:
        if a==b or c==d:continue
        x=''.join(fuzzy_key(words[i]) for i in range(a,b));y=''.join(fuzzy_key(reference[i]['word']) for i in range(c,d))
        sim=similarity(x,y)
        if x and y and (x==y or sim>=.84):
            matched.update(range(a,b));mapping.append({'manual':[a,b],'acoustic':[c,d],'similarity':round(sim,3)})
    return [float(t) for _,t in seeds],{'matched':len(matched),'coverage':round(len(matched)/len(words),4),
        'matched_indices':sorted(matched),'uncertain_seed_indices':uncertain,'mapping':mapping,
        'reference_words':len(reference),'reference_text_is_not_output':True}

def vad_seed(path,words,duration):
    """Use speech activity only to position candidate windows, not final words."""
    intervals=[];backend='whole_audio_candidate_only'
    try:
        from faster_whisper.vad import get_speech_timestamps,VadOptions
        import numpy as np
        with wave.open(str(path),'rb') as f: x=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').astype(np.float32)/32768
        spans=get_speech_timestamps(x,VadOptions(min_silence_duration_ms=350,speech_pad_ms=120),sampling_rate=16000)
        intervals=[(max(0.,s['start']/16000),min(duration,s['end']/16000)) for s in spans if s['end']>s['start']]
        backend='faster_whisper_vad'
    except (ImportError,AttributeError,TypeError,ValueError,OSError):pass
    if not intervals:intervals=[(0.,duration)]
    lengths=[max(1,len(key(w))) for w in words];total=sum(lengths);active=sum(b-a for a,b in intervals)
    def at(q):
        target=min(active,max(0.,q*active));used=0.
        for a,b in intervals:
            if used+b-a>=target:return min(b,a+target-used)
            used+=b-a
        return intervals[-1][1]
    seeds=[];n=0
    for z in lengths:seeds.append(at(n/total));n+=z
    return seeds,{'backend':backend,'intervals':[[round(a,3),round(b,3)] for a,b in intervals],
                  'note':'Candidate window seeds only; not published word timestamps.'}

def chunks(seeds,duration,max_seconds=12.,max_words=45,overlap=1.5):
    """Disjoint text ranges, overlapping bounded source windows, no silence padding."""
    if not seeds or duration<=0:raise ValueError('No candidate timing seeds')
    out=[];i=0
    while i<len(seeds):
        j=i+1
        while j<len(seeds) and j-i<max_words and seeds[j]-seeds[i]<max_seconds:j+=1
        def bounds(k):
            # Include local context but do not drag long leading/trailing silence
            # into a 30-second encoder window. Adjacent windows overlap normally.
            left=max(0.,seeds[i]-1.5)
            if i:
                mid=(seeds[i-1]+seeds[i])/2
                left=max(0.,min(seeds[i]-.4,max(mid-overlap,seeds[i]-4.)))
            right=min(duration,seeds[k-1]+2.5)
            if k<len(seeds):
                mid=(seeds[k-1]+seeds[k])/2
                right=min(duration,max(seeds[k-1]+.8,min(mid+overlap,seeds[k-1]+4.)))
            return max(0.,left),min(duration,right)
        left,right=bounds(j)
        while right-left>28.5 and j-i>1:
            j=i+max(1,(j-i)//2);left,right=bounds(j)
        if right<=left or right-left>28.5:raise ValueError('Candidate alignment window cannot be bounded safely')
        out.append({'a':i,'b':j,'start':left,'end':right});i=j
    return out

def _whisper_align(path,words,seeds,duration,model,lang,threads):
    """Run actual supplied-text Whisper cross-attention alignment, no ASR text."""
    import numpy as np
    from faster_whisper import WhisperModel
    from faster_whisper.tokenizer import Tokenizer
    from faster_whisper.audio import pad_or_trim
    if not (Path(model)/'model.bin').is_file():raise FileNotFoundError(f'Local Whisper alignment model missing: {model}')
    m=WhisperModel(str(model),device='cpu',compute_type='int8',cpu_threads=max(1,min(2,int(threads))),local_files_only=True)
    tok=Tokenizer(m.hf_tokenizer,True,task='transcribe',language=lang)
    with wave.open(str(path),'rb') as f: x=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').astype(np.float32)/32768
    output=[];details=[]
    for c in chunks(seeds,duration):
        a,b=c['a'],c['b'];start,end=c['start'],c['end'];samples=x[int(start*16000):int(end*16000)]
        if len(samples)<1600:
            output.extend([None]*(b-a));details.append({**c,'status':'empty_audio'});continue
        try:
            mel=m.feature_extractor(samples);enc=m.encode(pad_or_trim(mel));ids=tok.encode(' '+' '.join(words[a:b]))
            raw=m.find_alignment(tok,[ids],enc,min(mel.shape[-1],int(len(samples)/160)))[0]
            raw=[z for z in raw if z.get('word','').strip() and key(z.get('word',''))]
            # The aligner may join/split punctuation. Never silently remap a
            # different lexical sequence or fabricate missing acoustic words.
            target=''.join(key(w) for w in words[a:b]);actual=''.join(key(z['word']) for z in raw)
            if target!=actual or len(raw)!=b-a:
                output.extend([None]*(b-a));details.append({**c,'status':'tokenization_mismatch','returned':len(raw),'expected':b-a});continue
            for z in raw:
                output.append({'start':float(z['start'])+start,'end':float(z['end'])+start,
                               'probability':float(z.get('probability',0.))})
            details.append({**c,'status':'aligned','words':len(raw)})
        except Exception as e:
            output.extend([None]*(b-a));details.append({**c,'status':'failed','error':f'{type(e).__name__}: {str(e)[:350]}'})
    return output,details

def validate_forced(words,rows,duration,min_probability=.10,seed=None,reference=None):
    """Return accepted actual aligner starts and explicit unresolved reasons."""
    accepted=[];issues=[];last_start=-1.;last_end=0.
    for i,w in enumerate(words):
        z=rows[i] if i<len(rows) else None;why=[]
        if not isinstance(z,dict):why=['no_forced_alignment']
        else:
            s,e,p=z.get('start'),z.get('end'),z.get('probability')
            if not all(isinstance(v,(int,float)) and math.isfinite(v) for v in (s,e,p)):why.append('invalid_alignment_values')
            else:
                if not 0<=s<duration or not s<e<=duration+.03:why.append('outside_audio_or_zero_duration')
                if not 0<=p<=1 or p<min_probability:why.append('low_alignment_probability')
                if s<last_start-.025 or s<last_end-.12:why.append('nonmonotonic_or_overlapping_alignment')
                if seed is not None and i<len(seed) and abs(s-seed[i])>2.5:why.append('large_deviation_from_candidate_window')
                # If a genuine acoustic reference matched this word, a large
                # disagreement is a review issue, not a reason to trust either.
                if reference and i in set(reference.get('matched_indices',[])) and seed is not None and abs(s-seed[i])>1.5:why.append('reference_forced_timing_disagreement')
        if why:issues.append({'index':i,'word':w,'reasons':why,'candidate':z});accepted.append(None)
        else:
            accepted.append(round(float(z['start']),3));last_start=float(z['start']);last_end=float(z['end'])
    if len(rows)!=len(words):
        if len(rows)>len(words):issues.append({'index':None,'word':None,'reasons':['extra_aligner_rows']})
    # Equal starts at millisecond precision can create zero-duration captions.
    for i in range(1,len(accepted)):
        if accepted[i] is not None and accepted[i-1] is not None and accepted[i]<=accepted[i-1]:
            issues.append({'index':i,'word':words[i],'reasons':['nonincreasing_published_start']});accepted[i]=None
    return accepted,issues

def publish(p,words,times,report,*,reviewed_indices=(),review_plan_sha256=None):
    p=Path(p);out=p/'asr'/'manual';result=[[w,t] for w,t in zip(words,times)];transcript_hash=digest(result)
    report.update(transcript_sha256=transcript_hash,review_attested=bool(reviewed_indices),
                  human_reviewed_indices=list(reviewed_indices),review_plan_sha256=review_plan_sha256)
    status={'version':1,'mode':report['mode'],'transcript_source':'manual','source_sha256':report['source_sha256'],
            'manual_text_sha256':report['manual_text_sha256'],'transcript_sha256':transcript_hash,
            'alignment_status':'success','unresolved_indices':[],'verified':False,
            'report':'asr/manual/alignment-report.json','automatic_transcript_source_used':False,
            'automatic_consensus_skipped':True,'acoustic_reference_used':report.get('acoustic_reference_used',False),
            'sentence_boundaries_untrusted':True,'line_breaks_untrusted':True,
            'review_attested':bool(reviewed_indices),'human_reviewed_indices':list(reviewed_indices),
            'review_plan_sha256':review_plan_sha256}
    write(p/'words.json',result);write(p/'word_review.json',[]);write(p/'transcription_status.json',status)
    write(out/'alignment-report.json',report)
    return result

def review_project(p,plan_path):
    """Host-only acoustic review of unresolved words; no user timestamps required.

    The plan is an explicit attestation that the host listened to the original
    audio. It may only resolve already-flagged indices and must match both hashes.
    """
    from asr_engines import audio_info
    from pipeline_guard import record
    p=Path(p).resolve();out=p/'asr'/'manual';report=read(out/'alignment-report.json');plan=read(plan_path)
    if report.get('alignment_status')!='partial':raise ValueError('Manual review requires an existing partial alignment')
    raw=(p/'transcript-manual.txt').read_text(encoding='utf-8');words=tokenize(raw)
    _,audio_hash=audio_info(p/'a.wav')
    text_hash=hashlib.sha256(raw.encode('utf-8')).hexdigest()
    if audio_hash!=report.get('source_sha256') or text_hash!=report.get('manual_text_sha256'):
        raise ValueError('Current audio or manual text differs from the partial alignment')
    if plan.get('source_sha256')!=audio_hash or plan.get('manual_text_sha256')!=text_hash:
        raise ValueError('Review plan hashes do not match current source and manual text')
    unresolved=set(report.get('unresolved_indices',[]));decisions=plan.get('decisions')
    if not isinstance(decisions,list) or not decisions:raise ValueError('Review plan needs measured decisions')
    candidate=out/'forced-alignment-candidates.json'
    if not candidate.is_file() or sha(candidate)!=report.get('candidate_sha256'):raise ValueError('Saved alignment candidates are missing or changed')
    rows=read(candidate)['words'];seen=set()
    if len(rows)!=len(words):raise ValueError('Candidate count differs from manual text')
    for d in decisions:
        i=d.get('index')
        if type(i)!=int or i not in unresolved or i in seen:raise ValueError('Review may address each unresolved index once only')
        if d.get('evidence')!='audio_listened':raise ValueError('Review timing requires actual listening to original audio')
        start,end=d.get('start'),d.get('end')
        if not all(isinstance(v,(int,float)) and not isinstance(v,bool) and math.isfinite(v) for v in (start,end)):
            raise ValueError('Review start/end must be finite measured seconds')
        rows[i]={'start':float(start),'end':float(end),'probability':1.,'timing_source':'host_audio_listening'};seen.add(i)
    if seen!=unresolved:raise ValueError('Review must resolve every flagged index before publication')
    times,issues=validate_forced(words,rows,float(report['duration']),0.,None,None)
    if issues or any(t is None for t in times):
        write(out/'review-validation.json',{'issues':issues,'message':'Review times remain invalid/nonmonotonic; nothing published.'})
        raise ValueError('Reviewed times failed monotonic/audio-duration validation')
    report.update(alignment_status='success',unresolved_indices=[],issues=[],
                  alignment_note='Unresolved word timing explicitly attested by host listening; not a claim that every word was human-verified.')
    write(out/'review-plan-used.json',plan)
    publish(p,words,times,report,reviewed_indices=sorted(seen),review_plan_sha256=sha(plan_path))
    record(p,'manual_transcript_review',alignment_status='success',reviewed_indices=sorted(seen),
           words_sha256=sha(p/'words.json'),report_sha256=sha(out/'alignment-report.json'))
    return report

def align_project(p,text_path,lang='ar',model=None,threads=2,method='auto',min_probability=.10):
    from common import WHISPER
    from asr_engines import audio_info,normalize_audio,whisper_words
    p=Path(p).resolve();src=p/'a.wav';text_path=Path(text_path).resolve();out=p/'asr'/'manual';out.mkdir(parents=True,exist_ok=True)
    if not src.is_file():raise FileNotFoundError('Original a.wav missing; inspect the video first')
    if not text_path.is_file():raise FileNotFoundError('Manual transcript file missing')
    raw=text_path.read_text(encoding='utf-8-sig');words=tokenize(raw);model=Path(model or os.environ.get('REELKIT_WHISPER_MODEL',WHISPER)).resolve()
    audio=normalize_audio(src,out/'normalized.wav');duration,audio_hash=audio_info(audio)
    if (p/'project.json').exists():
        j=read(p/'project.json');duration=min(duration,float(j['auto']['speech'])/float(j['auto']['fps']))
    if duration<=0:raise ValueError('No audio in project timebase')
    text_hash=hashlib.sha256(raw.encode('utf-8')).hexdigest();(p/'transcript-manual.txt').write_text(raw,encoding='utf-8')
    model_hash=sha(model/'model.bin') if (model/'model.bin').is_file() else None
    cache_key=digest({'revision':REVISION,'implementation_sha256':sha(Path(__file__)),'audio_sha256':audio_hash,'text_sha256':text_hash,'duration':duration,'model_sha256':model_hash,'language':lang,'method':method,'min_probability':min_probability})
    old_report=out/'alignment-report.json'
    if old_report.exists() and (p/'words.json').exists() and (p/'transcription_status.json').exists():
        try:
            prior=read(old_report);status=read(p/'transcription_status.json');existing=read(p/'words.json')
            if prior.get('cache_key')==cache_key and prior.get('alignment_status')=='success' and status.get('transcript_sha256')==digest(existing) and [r[0] for r in existing]==words and not status.get('unresolved_indices'):
                from pipeline_guard import record
                record(p,'manual_transcript_alignment',alignment_status='success',cache_hit=True,words_sha256=sha(p/'words.json'),report_sha256=sha(old_report),acoustic_reference_used=prior.get('acoustic_reference_used',False))
                return {**prior,'cache_hit':True}
        except (OSError,ValueError,KeyError,TypeError):pass
    # A failed/repeated attempt must not leave old timings looking current.
    for name in ('words.json','word_review.json','transcription_status.json'):(p/name).unlink(missing_ok=True)
    report={'version':1,'revision':REVISION,'mode':'manual_text_acoustic_alignment','transcript_source':'manual',
            'source_sha256':audio_hash,'manual_text_sha256':text_hash,'duration':duration,'word_count':len(words),
            'language':lang,'model':str(model),'model_sha256':model_hash,'method':method,'cache_key':cache_key,'manual_text_authoritative':True,
            'automatic_consensus_skipped':True,'automatic_transcript_source_used':False,
            'sentence_boundaries_untrusted':True,'line_breaks_untrusted':True,
            'acoustic_reference_used':False,'alignment_status':'failed','verified':False,'unresolved_indices':list(range(len(words)))}
    write(out/'alignment-report.json',report)
    reference=None;seed=None;refinfo={'coverage':0.,'matched':0};errors=[]
    try:
        if method=='auto':
            try:
                # One decode, timing evidence only; no consensus, no text replacement.
                ref=whisper_words(audio,model,lang,threads=max(1,min(2,threads)))
                ref=sanitize(ref,duration);write(out/'acoustic-reference.json',{'words':ref,'source_sha256':audio_hash,'role':'timing_evidence_only'})
                seed,refinfo=seed_reference(words,ref,duration);reference=ref;report['acoustic_reference_used']=bool(ref)
            except Exception as e:errors.append({'stage':'acoustic_reference','error':f'{type(e).__name__}: {str(e)[:500]}'})
        if seed is None or refinfo.get('coverage',0)<.35:
            seed,vad=vad_seed(audio,words,duration);report['candidate_seed']=vad
            report['candidate_seed']['reference_rejected_for_seeding']=bool(reference)
        else:report['candidate_seed']={'backend':'single_whisper_reference','note':'Candidate seeds only; forced aligner supplies published timings.'}
        report['reference_evidence']=refinfo
        rows,detail=_whisper_align(audio,words,seed,duration,model,lang,threads)
        write(out/'forced-alignment-candidates.json',{'words':rows,'chunks':detail,'source_sha256':audio_hash,'manual_text_sha256':text_hash})
        report['candidate_sha256']=sha(out/'forced-alignment-candidates.json')
        times,issues=validate_forced(words,rows,duration,min_probability,seed,refinfo)
        # Without reference anchors, require stronger actual aligner evidence.
        if refinfo.get('matched',0)==0:
            for i,z in enumerate(rows):
                if i<len(times) and times[i] is not None and z.get('probability',0)<max(.20,min_probability):
                    times[i]=None;issues.append({'index':i,'word':words[i],'reasons':['unanchored_alignment_requires_probability_0.20']})
        unresolved=sorted({q['index'] for q in issues if isinstance(q.get('index'),int)})
        if len(rows)!=len(words) or any(t is None for t in times):unresolved=sorted(set(unresolved)|{i for i,t in enumerate(times) if t is None})
        report.update(alignment_status='success' if not unresolved and len(rows)==len(words) else 'partial',
                      unresolved_indices=unresolved,issues=issues,chunks=detail,errors=errors,
                      alignment_backend='faster-whisper-supplied-text-cross-attention',
                      alignment_note='Model-derived acoustic timing, not human-verified; inspect flagged segments. No estimated seed is published.')
        write(out/'alignment-report.json',report)
        if report['alignment_status']!='success':
            write(out/'unresolved.json',{'indices':unresolved,'issues':issues,'message':'Automatic timing could not be established safely; no words.json was published.'})
            return report
        publish(p,words,times,report)
        from pipeline_guard import record
        record(p,'manual_transcript_alignment',alignment_status='success',cache_hit=False,words_sha256=sha(p/'words.json'),report_sha256=sha(out/'alignment-report.json'),acoustic_reference_used=report['acoustic_reference_used'])
        return report
    except Exception as e:
        errors.append({'stage':'forced_alignment','error':f'{type(e).__name__}: {str(e)[:600]}'})
        report.update(errors=errors,alignment_status='failed');write(out/'alignment-report.json',report)
        raise

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('project');g=a.add_mutually_exclusive_group(required=True);g.add_argument('--text');g.add_argument('--review-plan');a.add_argument('--lang',default='ar');a.add_argument('--model');a.add_argument('--threads',type=int,default=2);a.add_argument('--method',choices=['auto','forced'],default='auto');a.add_argument('--min-probability',type=float,default=.10);a=a.parse_args()
    from policy_gate import validate as require_policy
    require_policy(a.project)
    if not 0<=a.min_probability<=1:raise ValueError('--min-probability must be 0..1')
    r=review_project(a.project,a.review_plan) if a.review_plan else align_project(a.project,a.text,a.lang,a.model,a.threads,a.method,a.min_probability)
    print(json.dumps({k:r.get(k) for k in ('transcript_source','alignment_status','word_count','unresolved_indices','acoustic_reference_used')},ensure_ascii=False))
    if r['alignment_status']!='success':print('Manual transcript preserved, but timing unresolved. See asr/manual/alignment-report.json; no render.',file=sys.stderr);return 2
    return 0
if __name__=='__main__':
    try:raise SystemExit(main())
    except (ValueError,FileNotFoundError,RuntimeError,OSError,KeyError) as e:print('Manual transcript:',e,file=sys.stderr);raise SystemExit(1)
