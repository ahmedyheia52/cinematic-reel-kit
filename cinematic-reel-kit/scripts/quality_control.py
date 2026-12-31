"""Deterministic repair of measured layout warnings, not semantic/pixel QA."""
import re

def repair_layout(j,info):
    """Conservatively reduce caption sizes, never drop words, change timing,
    or touch source. Returns changes; remaining warnings need host inspection.
    """
    changes=[];roles={'small':100,'mid':165,'key':235,'huge':330,'accent':235,'pill':145}
    for item in info:
        i=item['i']-1
        if i>=len(j['scenes']):continue
        s=j['scenes'][i]
        factors=[]
        for w in item.get('warn',[]):
            m=re.search(r'text shrunk to (\d+)%',w)
            if m:factors.append(min(.93,int(m[1])/100/.80))
            elif 'px left for the prop' in w:factors.append(.84)
        if not factors:continue
        factor=max(.62,min(factors))
        old=[l.get('s',roles.get(l.get('role','key'),235)) for l in s.get('lines',[])]
        for l,z in zip(s.get('lines',[]),old):l['s']=max(72,round(z*factor))
        new=[l['s'] for l in s.get('lines',[])]
        if new!=old:changes.append({'scene':i+1,'repair':'caption sizing from actual layout warning','before':old,'after':new})
    return changes
