"""Store a single zone per scene, invalidate on actual project/assets changes."""
from pathlib import Path
import json
from render_cache import digest, input_stamp, atomic_json

# Product version stays V9; cache revision must not reuse the broken y=496 band.
LAYOUT_REVISION='v9-card-geometry-2'

def cached_plan(p,j,kit):
    p=Path(p)
    try:
        report=json.loads((p/'typography-layout.json').read_text(encoding='utf-8'))
        if report.get('version')!=9 or report.get('revision')!=LAYOUT_REVISION or report.get('stamp')!=input_stamp(p,j,kit) or report.get('project_digest')!=digest(j):return None
        decisions=report['scenes']
        if len(decisions)!=len(j['scenes']):return None
        if any(z and s.get('captionZone')!=z.get('zone') for s,z in zip(j['scenes'],decisions)):return None
        return report
    except (OSError,ValueError,KeyError,TypeError):return None

def save_plan(p,j,kit,decisions):
    p=Path(p)
    if len(decisions)!=len(j['scenes']):raise ValueError('Typography scene count mismatch')
    for s,d in zip(j['scenes'],decisions):
        if d:
            s['captionZone']=d['zone']
            if d.get('downgrade')=='card':
                s['footage']='card';s['speakerShot']='locked'
    atomic_json(p/'project.json',j)
    report={'version':9,'revision':LAYOUT_REVISION,'stamp':input_stamp(p,j,kit),'project_digest':digest(j),'scenes':decisions,
            'note':'Exact shared card frame geometry or small composited-frame detail/motion proxy; review actual frames. Zone fixed within scene.'}
    atomic_json(p/'typography-layout.json',report)
    return report
