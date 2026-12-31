"""Prepare the optional independent local Arabic ASR model. No audio is uploaded.
Model source: official Vosk distribution / Apache-2.0 (MGB-2 Arabic).
"""
from pathlib import Path
import importlib.util, os, shutil, subprocess, sys, tempfile, urllib.request, zipfile
from common import HOME

MODEL='vosk-model-ar-mgb2-0.4'
URL='https://alphacephei.com/vosk/models/'+MODEL+'.zip'
MAX_DOWNLOAD=450*1024*1024
MAX_EXPANDED=2*1024*1024*1024

def valid(path):
    return (path/'am'/'final.mdl').is_file() and (path/'conf'/'model.conf').is_file() and (path/'graph').is_dir()

def prepare_vosk(download=True):
    model=Path(os.environ.get('REELKIT_VOSK_MODEL',str(Path(HOME)/'vosk-ar'))).expanduser()
    try:
        if importlib.util.find_spec('vosk') is None:
            print('Installing independent Vosk runtime (optional)',flush=True)
            subprocess.run([sys.executable,'-m','pip','install','-q','vosk'],check=True,timeout=180)
        if valid(model):
            print('Vosk model already available:',model);return True
        if os.environ.get('REELKIT_VOSK_MODEL'):
            raise ValueError('Configured model path is incomplete. Install a compatible local model at that path.')
        if not download:return False
        model.parent.mkdir(parents=True,exist_ok=True)
        print('Downloading official Arabic Vosk model (~318 MB, once; no audio uploaded)',flush=True)
        with tempfile.TemporaryDirectory(dir=model.parent) as tmp:
            tmp=Path(tmp);archive=tmp/'model.zip';total=0
            with urllib.request.urlopen(URL,timeout=45) as response, archive.open('wb') as out:
                while True:
                    chunk=response.read(1024*1024)
                    if not chunk:break
                    total+=len(chunk)
                    if total>MAX_DOWNLOAD:raise ValueError('Downloaded archive exceeds size limit')
                    out.write(chunk)
            with zipfile.ZipFile(archive) as z:
                members=z.infolist()
                if sum(i.file_size for i in members)>MAX_EXPANDED:raise ValueError('Model archive exceeds unpack limit')
                for i in members:
                    name=Path(i.filename)
                    if name.is_absolute() or '..' in name.parts or not name.parts or name.parts[0]!=MODEL or ((i.external_attr>>16)&0o170000)==0o120000:
                        raise ValueError('Invalid path in model archive')
                z.extractall(tmp/'extract')
            unpack=tmp/'extract'/MODEL
            if not valid(unpack):raise ValueError('Unpacked model missing required files')
            # Existing custom/partial models are never overwritten.
            if model.exists():raise ValueError('Incomplete model directory exists; move it aside before reinstalling')
            shutil.move(str(unpack),str(model))
        print('Vosk ready:',model);return True
    except Exception as e:
        print('WARNING: independent engine setup could not finish:',str(e)[:220],file=sys.stderr)
        print('Whisper can still run, but the transcript must be labelled single-family. Add a verified Vosk installation or import a second actual engine output.',file=sys.stderr)
        return False

if __name__=='__main__':raise SystemExit(0 if prepare_vosk() else 2)
