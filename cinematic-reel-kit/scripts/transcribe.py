"""V5 autonomous transcription: multiple local ASR engines + auditable consensus.
Usage:
  transcribe.py PROJECT                       Whisper + Arabic Vosk + optional second Whisper pass
  transcribe.py PROJECT --lang en              English (provide matching Vosk model)
  transcribe.py PROJECT --import-candidate FILE.json  add a genuine independently obtained result
  transcribe.py PROJECT --review-only --import-candidate FILE.json
  transcribe.py PROJECT --text exact.txt        authoritative manual text; V9.1 acoustic alignment, no timestamps needed
  transcribe.py PROJECT --srt exact.srt         retain user-supplied wording; mark estimated timings
  transcribe.py PROJECT --file check.wav      audit the final mix; never overwrites source transcript
"""
from __future__ import annotations
import argparse, os, sys, json, math, re, wave, hashlib, tempfile, shutil
from pathlib import Path
from common import HOME, WHISPER, RUNTIME
from asr_runtime import run_isolated
from asr_consensus import digest,key,aligned,reconcile,review_windows,rewrite_exact,sanitize,apply_audio_review
from asr_engines import audio_info,normalize_audio,whisper_words,vosk_words,import_words,attempt

def atomic(path,value):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile('w',encoding='utf-8',dir=path.parent,delete=False) as f:
        json.dump(value,f,ensure_ascii=False,indent=2,allow_nan=False);tmp=f.name
    os.replace(tmp,path)

def read_json(path):return json.loads(Path(path).read_text(encoding='utf-8'))

def duration_limit(p,duration,audio_name):
    # The director's timebase ends on the last encoded source frame.
    if audio_name=='a.wav' and (p/'project.json').exists():
        j=read_json(p/'project.json');a=j['auto'];return min(duration,float(a['frames'])/float(a['fps']))
    return duration

def source_path(p,name):
    f=Path(name);return f if f.is_absolute() else p/f

def srt_words(path,duration):
    rows=[]
    def tm(s):
        h,m,t=s.replace(',','.').split(':');return int(h)*3600+int(m)*60+float(t)
    for block in re.split(r'\n\s*\n',Path(path).read_text(encoding='utf-8-sig').strip()):
        m=re.search(r'(\d+:\d+:\d+[,.]\d+)\s*-->\s*(\d+:\d+:\d+[,.]\d+)',block)
        if not m:continue
        start,end=tm(m[1]),tm(m[2]);text=re.sub(r'<[^>]+>','',block[m.end():]).strip()
        if text:rows.append({'word':text,'start':start,'end':end,'timing':'estimated','confidence':None})
    return sanitize(rows,duration)

def extract_windows(path,out,windows):
    clips=out/'clips';clips.mkdir(exist_ok=True)
    with wave.open(str(path),'rb') as f:
        params=f.getparams();n=f.getnframes()
        for w in windows:
            a=max(0,min(n,int(w['start']*16000)));b=min(n,max(a,int(math.ceil(w['end']*16000))))
            f.setpos(a)
            with wave.open(str(clips/(w['id']+'.wav')),'wb') as dst:
                dst.setparams(params);dst.writeframes(f.readframes(b-a))
            w['clip']='clips/'+w['id']+'.wav'

def clip_result_words(result,duration):
    # Audio can exceed video length by a fraction of a frame. Omit tokens that
    # start beyond the renderable video, but report them separately.
    ws=result['words'];result['outside_video']=[w for w in ws if w['start']>=duration]
    result['words']=[{**w,'end':min(w['end'],duration)} for w in ws if w['start']<duration]
    if result['status']=='ok' and not result['words']:result['status']='empty'
    return result

def show(rows,review):
    bad=set(review)
    for i in range(0,len(rows),12):
        print(' '.join(f'{w}@{t:.3f}'+('?' if i+k in bad else '') for k,(w,t) in enumerate(rows[i:i+12])))

def persist(p,out,report,source_mode,path):
    # Review decisions and exact source hash must survive before publishing
    # compatible words.json. Do not present an unverified draft as verified.
    windows=review_windows(report)
    extract_windows(path,out,windows)
    report['review_windows']=windows
    atomic(out/'consensus.json',report)
    atomic(out/'words.json',report['words']);atomic(out/'word_review.json',report['word_review'])
    # Check-mix audits have their own directory and never change source data.
    if source_mode:
        atomic(p/'words.json',report['words']);atomic(p/'word_review.json',report['word_review'])
        atomic(p/'transcription_status.json',{'version':5,'mode':report['mode'],'source_sha256':report['source_sha256'],
            'transcript_sha256':digest(report['words']),'families':report['engine_families'],'unresolved_indices':report['word_review'],
            'verified':report['verified'],'report':'asr/source/consensus.json','review_windows':len(windows)})
    show(report['words'],report['word_review'])
    print(f"ASR: {len(report['words'])} words; {len(report['engine_families'])} independent engine families; {len(report['word_review'])} word(s) flagged; {len(windows)} review window(s).")
    print('Report:',out/'consensus.json')

def compare_mix(p,out,report):
    if not (p/'words.json').exists():return
    source=read_json(p/'words.json')
    a=[{'word':w,'start':t,'end':t+.1} for w,t in source]
    b=[{'word':w,'start':t,'end':t+.1} for w,t in report['words']]
    # Compare lexical sequence, not absolute source time (manual --keep may
    # change timebase). If non-full source, explicitly mark limitation.
    ops=aligned(a,b,timed=False);diff=[]
    for i,j,k,l in ops:
        x=[w['word'] for w in a[i:j]];y=[w['word'] for w in b[k:l]]
        if ''.join(map(key,x))!=''.join(map(key,y)):
            diff.append({'source_indices':[i,j],'mix_indices':[k,l],'source':' '.join(x),'mix':' '.join(y)})
    j=read_json(p/'project.json') if (p/'project.json').exists() else {}
    au=j.get('auto',{});full=au.get('segs')==[[0,au.get('speech'),0]] if au else None
    atomic(out/'mix-comparison.json',{'source_full_length':full,'source_words':len(a),'mix_words':len(b),'differences':diff,
         'warning':'ASR differences are a listening checklist, not proof that the mix lost a word.'})
    print('Final mix comparison:',len(diff),'difference(s);',out/'mix-comparison.json')

def main():
    a=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('p');a.add_argument('--lang',default='ar');a.add_argument('--hint');a.add_argument('--text');a.add_argument('--srt')
    a.add_argument('--review-plan',help='apply explicit source-listening corrections to consensus decisions');a.add_argument('--file',default='a.wav');a.add_argument('--engines',default='whisper,vosk,whisper-review',help='ordered comma-separated list of local adapters')
    a.add_argument('--whisper-model',default=os.environ.get('REELKIT_WHISPER_MODEL',WHISPER))
    a.add_argument('--review-model',default=os.environ.get('REELKIT_WHISPER_REVIEW_MODEL'),help='optional stronger local CTranslate2 model')
    a.add_argument('--vosk-model',default=os.environ.get('REELKIT_VOSK_MODEL'))
    a.add_argument('--import-candidate',action='append',default=[]);a.add_argument('--review-only',action='store_true',help='reconcile saved current-audio engine outputs with new imported candidates')
    a.add_argument('--require-two',action='store_true',help='exit nonzero if fewer than two actual independent families succeeded')
    a.add_argument('--fresh-asr',action='store_true',help='ignore exact-input cached candidates');a.add_argument('--threads',type=int,default=RUNTIME['cpu_threads']);a.add_argument('--legacy',action='store_true',help='opt in to V4 single-model/forced-alignment behavior')
    args=a.parse_args();p=Path(args.p).resolve()
    from policy_gate import validate as require_policy
    require_policy(p)
    if args.legacy:
        import subprocess
        return subprocess.run([sys.executable,str(Path(__file__).with_name('transcribe_legacy.py')),*[x for x in sys.argv[1:] if x!='--legacy']]).returncode
    if sum(bool(x) for x in (args.text,args.srt,args.review_plan,args.review_only))>1:a.error('Choose one transcript review mode')
    if args.text:
        if args.file!='a.wav':a.error('--text is for the original source audio only')
        from manual_transcript import align_project
        r=align_project(p,args.text,args.lang,args.whisper_model,args.threads,'auto',.10)
        print(json.dumps({k:r.get(k) for k in ('transcript_source','alignment_status','word_count','unresolved_indices')},ensure_ascii=False))
        return 0 if r['alignment_status']=='success' else 2
    if args.threads<1:a.error('--threads must be positive')
    if RUNTIME['low_memory']:args.threads=min(args.threads,RUNTIME['cpu_threads'])
    source_mode=args.file=='a.wav';src=source_path(p,args.file)
    if not src.is_file():raise FileNotFoundError(f'Audio missing: {src}')
    out=p/'asr'/('source' if source_mode else 'check-'+hashlib.sha256(str(src.resolve()).encode()).hexdigest()[:10]);out.mkdir(parents=True,exist_ok=True)
    path=normalize_audio(src,out/'normalized.wav');audio_duration,audio_hash=audio_info(path);duration=duration_limit(p,audio_duration,args.file)
    if duration<=0:raise ValueError('No audio within video timebase')
    if args.review_plan:
        if not source_mode:raise ValueError('Review plan is a source transcript option')
        old=read_json(out/'consensus.json')
        if old.get('source_sha256')!=audio_hash or digest(read_json(p/'words.json'))!=digest(old['words']):raise ValueError('Source or current words differ from consensus')
        if old.get('mode') not in ('multi_engine_consensus','single_family_fallback','audio_review_attested'):raise ValueError('Review plan requires an engine consensus snapshot')
        report=apply_audio_review(old,read_json(args.review_plan))
        if not (out/'first-consensus.json').exists():atomic(out/'first-consensus.json',old)
        atomic(out/'previous-consensus.json',old)
        persist(p,out,report,True,path);return 0
    if args.text:
        # The text must be verified against audio by a human/host. User/host
        # supplies it; we do not synthesize corrections or rephrase quotations.
        if not source_mode:raise ValueError('Use --text only on source transcription')
        rows=read_json(p/'words.json');corrected=Path(args.text).read_text(encoding='utf-8-sig').split()
        result,uncertain=rewrite_exact(rows,corrected,duration)
        old=read_json(out/'consensus.json') if (out/'consensus.json').exists() else {}
        if old and old.get('source_sha256')!=audio_hash:raise ValueError('Previous transcript belongs to another audio file')
        # Carry forward uncertain timing for unchanged words unless their
        # exact original start is known. Never claim acoustic alignment.
        prior=set(old.get('word_review',[]));before=[{'word':w,'start':t,'end':t+.1} for w,t in rows];after=[{'word':w,'start':t,'end':t+.1} for w,t in result]
        for i,j,k,l in aligned(before,after,timed=False):
            if any(v in prior for v in range(i,j)):uncertain.extend(range(k,l))
        uncertain=sorted(set(uncertain))
        report=dict(version=1,primary_engine='reviewed_text',mode='reviewed_text_timing_estimate',duration=duration,source_sha256=audio_hash,
                    engine_families=old.get('engine_families',[]),words=result,word_review=uncertain,
                    transcript_sha256=digest(result),verified=False,reviewed_wording_supplied=True,
                    previous_consensus_sha256=old.get('transcript_sha256'),
                    decisions=[{'id':f't{i:04d}','start':t,'end':min(duration,result[i+1][1] if i+1<len(result) else t+.3),'output_words':[i,i+1],'selected':w,'review':True,'reasons':['timing_needs_audio_check'],'candidates':[]} for i,(w,t) in enumerate(result) if i in uncertain])
        if old:atomic(out/'previous-consensus.json',old)
        persist(p,out,report,True,path);return 0
    if args.srt:
        if not source_mode:raise ValueError('--srt is a source transcript option')
        ws=srt_words(args.srt,audio_duration)
        if not ws:raise ValueError('SRT has no valid timed words')
        r=clip_result_words(dict(id='supplied_srt',family='supplied',model='srt',status='ok',words=ws),duration)
        report=reconcile([r],duration);report['mode']='supplied_srt_estimated_word_timing';report['source_sha256']=audio_hash
        persist(p,out,report,source_mode,path);return 0
    results=[]
    if args.review_only:
        manifest=read_json(out/'engines.json')
        if manifest['source_sha256']!=audio_hash:raise ValueError('Saved engine results belong to different audio')
        results=manifest['results']
    else:
        requested=[s.strip() for s in args.engines.split(',') if s.strip()]
        if not requested and not args.import_candidate:raise ValueError('No ASR engine or import selected')
        if len(set(requested))!=len(requested) or set(requested)-{'whisper','vosk','whisper-review'}:raise ValueError('Invalid/duplicate ASR engine list')
        vosk_model=Path(args.vosk_model or Path(HOME)/('vosk-ar' if args.lang=='ar' else 'vosk-'+args.lang))
        review_model=Path(args.review_model or args.whisper_model)
        # If a separately installed stronger Whisper model exists, prefer it
        # as the first-pass transcription. Its second pass is NOT independent.
        for engine in requested:
            print('Transcribing:',engine,flush=True)
            model=vosk_model if engine=='vosk' else review_model if engine=='whisper-review' else Path(args.whisper_model)
            q={'engine':engine,'model':str(model.resolve()),'path':str(path.resolve()),'lang':args.lang,
               'hint':args.hint if engine=='whisper' else None,'duration':audio_duration,'threads':args.threads}
            r=run_isolated(q,out,audio_hash,fresh=args.fresh_asr)
            results.append(clip_result_words(r,duration))
            print(' ',r['status'],len(r['words']),'(cached)' if r.get('cache_hit') else '',r.get('error',''),flush=True)
    for f in args.import_candidate:
        r=clip_result_words(import_words(f,audio_hash,audio_duration),duration)
        results=[x for x in results if x['id']!=r['id']]+[r]
    atomic(out/'engines.json',{'source_sha256':audio_hash,'duration':audio_duration,'results':results})
    # Save complete raw candidates even on total failure for debugging.
    for i,r in enumerate(results):atomic(out/f'engine-{i+1:02d}.json',r)
    report=reconcile(results,duration)
    report.update(mode='multi_engine_consensus' if len(report['engine_families'])>=2 else 'single_family_fallback',
                  source_sha256=audio_hash,engines=[{k:v for k,v in r.items() if k!='words'} for r in results])
    if report['mode']=='single_family_fallback':
        print('WARNING: only one independent engine family available; results are NOT cross-engine verified.',file=sys.stderr)
    persist(p,out,report,source_mode,path)
    if not source_mode:compare_mix(p,out,report)
    if args.require_two and len(report['engine_families'])<2:return 2
    return 0

if __name__=='__main__':
    try:raise SystemExit(main())
    except (ValueError,FileNotFoundError,RuntimeError,OSError,KeyError) as e:print(f'ASR: {e}',file=sys.stderr);raise SystemExit(1)
