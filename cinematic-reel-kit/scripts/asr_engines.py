"""Local speech recognition adapters. All times are seconds in the original WAV.
No cloud API, external upload, or model download is performed by this module.
"""
from __future__ import annotations
import json, os, wave, subprocess, hashlib, time
from pathlib import Path
from asr_consensus import sanitize

def audio_info(path):
    with wave.open(str(path),'rb') as w:
        if w.getnchannels()!=1 or w.getframerate()!=16000 or w.getsampwidth()!=2 or w.getcomptype()!='NONE':
            raise ValueError('Expected 16 kHz mono PCM WAV, normalize first')
        duration=w.getnframes()/16000
    if duration<=0:raise ValueError('Empty audio')
    h=hashlib.sha256()
    with open(path,'rb') as src:
        for b in iter(lambda:src.read(1024*1024),b''):h.update(b)
    return duration,h.hexdigest()

def normalize_audio(source,dest):
    """Existing a.wav is usually already normalized. Copy no source video data."""
    source,dest=Path(source),Path(dest)
    try:audio_info(source);return source
    except (wave.Error,ValueError,EOFError):pass
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-y','-i',str(source),'-vn','-ac','1','-ar','16000','-c:a','pcm_s16le',str(dest)],check=True)
    audio_info(dest);return dest

def whisper_words(path,model,lang,*,hint=None,variant='primary',threads=4):
    import numpy as np
    from faster_whisper import WhisperModel
    if not (Path(model)/'model.bin').is_file():raise FileNotFoundError(f'Whisper model not available: {Path(model).name}; run setup.py')
    with wave.open(str(path),'rb') as w: samples=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype(np.float32)/32768
    m=WhisperModel(str(model),device='cpu',compute_type='int8',cpu_threads=threads,local_files_only=True)
    # Independent decoding pass on the same audio. It is still Whisper and
    # never counts as another independent engine family.
    opts=dict(language=lang,word_timestamps=True,beam_size=5 if variant=='primary' else 8,
              condition_on_previous_text=False,vad_filter=variant=='primary',temperature=0.,
              initial_prompt=hint if variant=='primary' else None)
    segments,_=m.transcribe(samples,**opts);rows=[]
    for seg in segments:
        for w in seg.words or []:
            if w.word.strip():rows.append({'word':w.word,'start':float(w.start),'end':float(w.end),'confidence':float(w.probability),'timing':'word'})
    return rows

def vosk_words(path,model):
    from vosk import Model,KaldiRecognizer,SetLogLevel
    model=Path(model)
    if not (model/'am'/'final.mdl').exists():raise FileNotFoundError(f'Vosk model not available: {model.name}; run setup.py --asr-only')
    SetLogLevel(-1);m=Model(str(model));rec=KaldiRecognizer(m,16000);rec.SetWords(True)
    rows=[]
    def append(raw):
        for w in json.loads(raw).get('result',[]):
            rows.append({'word':w['word'],'start':w['start'],'end':w['end'],'confidence':w.get('conf'),'timing':'word'})
    with wave.open(str(path),'rb') as f:
        while True:
            data=f.readframes(4000)
            if not data:break
            if rec.AcceptWaveform(data):append(rec.Result())
    append(rec.FinalResult());return rows

def import_words(path,audio_hash,duration):
    """Optional external engine result. Never infer the model or independence.
    An adapter/exporter must attach the SHA256 of the exact 16k source WAV.
    """
    r=json.loads(Path(path).read_text(encoding='utf-8'))
    if r.get('source_sha256')!=audio_hash:raise ValueError(f'{Path(path).name}: candidate audio hash does not match the exact WAV')
    if not isinstance(r.get('engine'),str) or not isinstance(r.get('family'),str) or not r['family'].strip():raise ValueError('Imported JSON needs engine and model family')
    if r.get('duration') is not None and abs(float(r['duration'])-duration)>.10:raise ValueError('Imported duration differs from source')
    # Canonicalize common names to avoid a fake independent Whisper vote.
    fam=r['family'].strip().lower()
    if 'whisper' in fam:fam='whisper'
    elif 'vosk' in fam or 'kaldi' in fam:fam='vosk'
    return dict(id='import:'+r['engine'],family=fam,model=r.get('model','external'),variant='import',
                status='ok',words=sanitize(r['words'],duration))

def attempt(id,family,model,variant,duration,fn):
    start=time.monotonic();r={'id':id,'family':family,'model':str(model),'variant':variant,'status':'failed','words':[]}
    try:
        r['words']=sanitize(fn(),duration);r['status']='ok' if r['words'] else 'empty'
        if not r['words']:r['error']='no usable words'
    except Exception as e:r['error']=f'{e.__class__.__name__}: {str(e)[:450]}'
    r['seconds']=round(time.monotonic()-start,2)
    return r
