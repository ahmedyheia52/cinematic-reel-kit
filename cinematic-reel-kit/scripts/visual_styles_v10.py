"""V10.2 semantic visual-style direction. Deterministic offline hints only; host-authored semantic plan remains authoritative.

V10.2 adds `editorial_portrait`: the speaker's real prepared cutout masked into
a filled accent disc with measured ticks on its circumference, a thin lead-in
caption above one large accent sentence, and every colour taken from the scene
palette. It needs prepared cutout masks, so the offline selector never picks it;
a host Director selects it explicitly for a beat that uses footage `cutout`."""
from __future__ import annotations
import re

STYLES={'cinematic_3d','editorial_motion','editorial_portrait','infographic_motion','speaker_focus','hybrid'}
# Styles printed on the light page rather than the dark one.
PAGE_STYLES={'editorial_motion','editorial_portrait','infographic_motion'}
# Styles that cannot exist without the prepared cutout masks from prep_footage.
CUTOUT_STYLES={'editorial_portrait'}
# Logical head top and disc geometry shared with engine/editorial-portrait.js.
PORTRAIT_HEAD_TOP=1020
PORTRAIT_RADIUS_RATIO=0.42
PORTRAIT_DISC_ABOVE_HEAD=0.20

def portrait_zone(top=238,width=1080,head_top=PORTRAIT_HEAD_TOP):
    """Caption band for a portrait scene: the top of the frame down to the disc,
    with room for the disc edge and its ticks. Exact integers, no guessing."""
    r=round(PORTRAIT_RADIUS_RATIO*width)
    disc_top=head_top-r*PORTRAIT_DISC_ABOVE_HEAD
    return {'x':84,'y':top,'w':912,'h':int(max(190,min(640,round(disc_top-top-52))))}
EDITORIAL_PALETTE={'cream':'#F2EBDD','red':'#C8102E','burgundy':'#3A0714','ink':'#171416','muted':'#B9AE9C'}

# Signals are deliberately broad, multilingual, and explainable. They do not claim emotion recognition.
# editorial_portrait is deliberately absent: it requires prepared cutout masks,
# so only an explicit host decision may select it.
SIGNALS={
 'editorial_motion':('سنة سنين سنوات تاريخ قبل بعد قصة حكاية مثال يعني تخيل اسأل سؤال حقيقة رقم ترتيب مرحلة','year years history before after story example imagine question fact number order stage'),
 'infographic_motion':('نسبة عدد أرقام رقم قياس مقارنة أكثر أقل ضعف نصف أول ثاني ثالث خطوات مراحل مستوى','percent number figures measure compare more less double half first second third steps stages level'),
 'speaker_focus':('أنا أنت احنا نحن انتوا اسمع اسأل أقول أقولك رأيي ركز بص لي شخصيا','i you we listen ask tell focus look personally'),
 'cinematic_3d':('عالم بحر جبل طريق نور ظلام باب شجرة بذرة مطر سفينة كهف فضاء','world sea mountain path light darkness door tree seed rain boat cave space'),
}

def _norm(s):
    s=s.lower()
    s=re.sub(r'[\u064b-\u065f\u0670ـ]','',s)
    return re.sub(r'[^\w\s]',' ',s)

def classify_style(text, mood='neutral', pacing=None, purpose='narrative', index=0, previous=None):
    """Return a style + transparent scores; editorial is selected only with evidence."""
    n=_norm(text); scores={k:0 for k in STYLES if k!='hybrid'}
    for style,(_arabic,_english) in SIGNALS.items():
        terms=_norm(_arabic+' '+_english).split()
        scores[style]=sum(1 for term in terms if term and re.search(r'(?<!\w)'+re.escape(term)+r'(?!\w)',n))
    if mood in ('story','reflection','emphasis','tension'): scores['editorial_motion']+=1
    if purpose in ('explanation','comparison','sequence','statistics'): scores['infographic_motion']+=3
    if purpose in ('direct_address','testimony','personal'): scores['speaker_focus']+=3
    if mood in ('prayer','hope') and scores['cinematic_3d']: scores['cinematic_3d']+=1
    # Keep an anchor style when evidence is weak; avoid forced editorial default.
    ranked=sorted(scores.items(),key=lambda x:(-x[1],x[0]))
    best,score=ranked[0]
    if score<2: best='speaker_focus' if purpose=='direct_address' else 'cinematic_3d'
    # Hybrid only when two distinct styles have meaningful evidence.
    second=next((k for k,v in ranked if k!=best and v>=2),None)
    if second and score>=3 and abs(score-scores[second])<=1: best='hybrid'
    # Deterministic anti-streak: if same style repeats 3 times, use second evidence-backed style.
    if previous==best and score<4 and second: best=second
    return {'style':best,'scores':scores,'reason':f"semantic signals: {', '.join(k for k,v in ranked if v)}; mood={mood}; purpose={purpose}"}

def validate_style(style):
    return style in STYLES
