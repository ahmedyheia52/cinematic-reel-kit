"""V9 word-preserving Arabic/Latin editorial caption grouping."""
import re
import unicodedata

HARD = ('.', '؟', '?', '!', '…', '؛')
SOFT = ('،', ',', ':')
# Only a conservative lexical hint to avoid orphan conjunctions/prepositions.
LINK = set('و ف ثم أو ام أم من في إلى الى على عن مع كل إن ان أن لكن حتى لا لم لن ما يا of the a an to in on and or but for with not'.split())
PLAIN = re.compile(r'[^\w\u0621-\u064a]+', re.UNICODE)

def plain(word):
    return PLAIN.sub('', ''.join(c for c in word.lower() if not unicodedata.combining(c)))

def units(word):
    return sum(0 if unicodedata.combining(c) else .55 if c.isascii() else .68 for c in word)

def width(rows, a, b):
    return sum(units(r['word']) for r in rows[a:b]) + max(0,b-a-1)*.48

def pause_between(rows, i, pauses):
    l,r=rows[i-1]['at'],rows[i]['at']
    return max([0]+[max(0,min(r,b)-max(l,a)) for a,b in pauses])

def group_ranges(rows,a,b,breaks=(),pauses=()):
    """Split at sense units, actual gaps and bounded reading load; exact coverage."""
    cuts=set(breaks); out=[];u=a
    while u<b:
        e=u+1
        while e<b:
            prev=rows[e-1]['word'].rstrip('»”"’)]}');gap=rows[e]['at']-rows[e-1]['at']
            trust_punctuation=not rows[e-1].get('input_punctuation_untrusted',False)
            hard=e in cuts or (trust_punctuation and prev.endswith(HARD)) or pause_between(rows,e,pauses)>=.34 or gap>=.8
            if hard:break
            if trust_punctuation and prev.endswith(SOFT) and e-u>=2:break
            over=e-u>=7 or width(rows,u,e+1)>26 or rows[e]['at']-rows[u]['at']>3.3
            if over:
                # Do not strand a connector at an artificial split.
                if e-u>=3 and plain(prev) in LINK:e-=1
                break
            e+=1
        out.append((u,e));u=e
    return out

def line_ranges(rows,a,b):
    if b-a<2 or width(rows,a,b)<=12.5:return [(a,b)]
    def penalty(k):
        l,r=width(rows,a,k),width(rows,k,b)
        return max(l,r)*.65+abs(l-r)*.75+(4 if plain(rows[k-1]['word']) in LINK else 0)+(0.7 if min(k-a,b-k)==1 and b-a>=4 else 0)
    k=min(range(a+1,b),key=penalty)
    return [(a,k),(k,b)]

EMPHASIS={'size':'emph_size','font':'emph_font','colour':'emph_colour'}

def caption_lines(rows,a,b,beat,encode,pauses=(),scene_end=None):
    groups=group_ranges(rows,a,b,beat.get('captionBreaks',()),pauses); result=[]
    keys=set(beat.get('emphasisWords',()))
    if 'focusWord' in beat:keys.add(beat['focusWord'])
    # The host names the emphasis treatment per scene; the default rotates so two
    # neighbouring scenes never carry the same one.
    emph_role=EMPHASIS.get(beat.get('emphasisStyle'),'emph_size')
    for g,(u,e) in enumerate(groups):
        # Explicit host editorial decisions, never automatic semantic claims.
        focus=next((k for k in sorted(keys) if u<=k<e),None)
        stop=rows[groups[g+1][0]]['at'] if g+1<len(groups) else scene_end
        off=None
        if stop is not None:
            last=rows[e-1]['at'];gap=stop-last
            off=min(stop,max(last+.12,stop-.11))
            # Long *measured* silences justify breathing room, not a guessed end of speech.
            for pa,pb in pauses:
                if pa>=last+.14 and pa<stop-.65 and pb-pa>=.65:
                    off=min(off,pa+.32)
                    break
        for x,y in line_ranges(rows,u,e):
            hit=focus is not None and x<=focus<y
            # The documented emphasis contract: the word group the Director marked
            # compiles in the accent role, which carries the larger display face and
            # the accent ink. Leaving an explicit size on the line would pin it to the
            # mid size and silently lose the emphasis.
            # The role supplies the size: mid is 165 and accent 235 in the upstream
            # ladder. Pinning a size here is what made every caption smaller than the
            # source and flattened the ladder.
            line={'t':' '.join(encode(r) for r in rows[x:y]),'role':emph_role if hit else 'mid','group':g,'motion':'quiet_reveal',
                  'typography':9,'emphasis':focus-x if hit else None}
            if off is not None:line['out']=round(off,3)
            result.append(line)
    return result
