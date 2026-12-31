"""Run one local recognizer in a disposable process; no model remains resident."""
import json,sys
from pathlib import Path
from runtime_budget import limit_native_threads
limit_native_threads()
from asr_engines import attempt,whisper_words,vosk_words
from render_cache import atomic_json

def main(request,output):
    q=json.loads(Path(request).read_text())
    e=q['engine'];m=Path(q['model']);duration=q['duration'];path=Path(q['path'])
    if e=='vosk':
        result=attempt(e,'vosk',m.name,'independent',duration,lambda:vosk_words(path,m))
    else:
        variant='review' if e=='whisper-review' else 'primary'
        result=attempt(e,'whisper',m.name,'review_no_vad' if variant=='review' else 'primary',duration,
            lambda:whisper_words(path,m,q['lang'],hint=q.get('hint'),variant=variant,threads=q['threads']))
    atomic_json(Path(output),result)

if __name__=='__main__':main(*sys.argv[1:])
