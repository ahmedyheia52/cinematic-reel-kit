// V7 stable scene color design. No per-frame palette flicker, no tint of
// source speaker skin tones or licensed footage. Caption contrast is computed
// against a conservative worst-case composite of the protective scrim.
export const GRADES={
 forest:{dark:'#122720',cream:'#F1EEE1',ink:'#162D25',accent:'#27634C',light:'#DCE6AB',color:'#254C3B'},
 earth:{dark:'#292019',cream:'#F7EBDD',ink:'#38291D',accent:'#85522F',light:'#F1CB9B',color:'#69482E'},
 dawn:{dark:'#2B2529',cream:'#FFF0DE',ink:'#352B26',accent:'#99542F',light:'#FFD39C',color:'#774B42'},
 amber:{dark:'#211D18',cream:'#F7EAD4',ink:'#352A1C',accent:'#80551E',light:'#F5D497',color:'#624526'},
 slate:{dark:'#17232B',cream:'#EAF0F0',ink:'#182B34',accent:'#375F72',light:'#BCE3E9',color:'#35515F'},
 water:{dark:'#112B33',cream:'#E8F3EF',ink:'#14343B',accent:'#246A72',light:'#BCEAE3',color:'#245A64'},
 night:{dark:'#111B30',cream:'#EDF0F9',ink:'#19243D',accent:'#4E608E',light:'#D6DDF4',color:'#303E61'},
 storm:{dark:'#142530',cream:'#EBF0F1',ink:'#142832',accent:'#426578',light:'#DBE4DC',color:'#345060'}
};
const HEX=/^#[0-9a-f]{6}$/i;
export const validHex=v=>typeof v==='string'&&HEX.test(v);
const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
const hex=vs=>'#'+vs.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
export function mix(a,b,k){return hex(rgb(a).map((v,i)=>v*(1-k)+rgb(b)[i]*k));}
export function luminance(c){return rgb(c).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);}
export function contrast(a,b){const x=luminance(a),y=luminance(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function paletteFor(base,grade,locked=false){
 const clean=Object.fromEntries(Object.entries(base||{}).filter(([,v])=>validHex(v)));
 const natural=GRADES[grade]||GRADES.forest;
 const p={...natural,...clean};
 if(!locked&&GRADES[grade]){
   for(const k of ['dark','color','cream','ink','accent','light'])p[k]=mix(natural[k],clean[k]||natural[k],k==='light'?.26:.18);
   delete p.accentText;delete p.onColor;delete p.colorText;delete p.second;
 }
 p.accentText=p.accentText||p.accent;
 return p;
}
const best=(choices,background)=>choices.filter(validHex).sort((a,b)=>contrast(b,background)-contrast(a,background))[0];
function choose(preferred,bg,alternatives){return [preferred,...alternatives].find(c=>validHex(c)&&contrast(c,bg)>=4.5)||best(['#FFFFFF','#000000'],bg);}
export function captionStyle(p,mode='dark',kind='normal',explicit,pill,variable=true){
 let bg=p[mode]||p.dark;const lighter=mode==='cream'||(mode==='color'&&luminance(bg)>.35);
 // Brand hue remains but scrim is pushed toward ink/paper for guaranteed
 // contrast on arbitrary footage. .80 plateau covers complete glyph ink box.
 const shade=mix(bg,lighter?'#FFFFFF':'#000000',.82),alpha=variable?.80:1;
 const worst=variable?mix(shade,lighter?'#000000':'#FFFFFF',1-alpha):bg;
 const preferred=kind==='accent'?(mode==='color'&&p.onColor?p.onColor:lighter?p.accentText:p.light):(mode==='color'&&p.colorText?p.colorText:lighter?p.ink:p.cream);
 let text=choose(explicit||preferred,worst,[preferred,p.ink,p.cream,lighter?'#000000':'#FFFFFF']);
 let fill=null;
 if(kind==='pill'){
   fill=[pill,lighter?p.accent:p.light,p.accent,p.cream,p.ink].find(c=>validHex(c)&&contrast(c,worst)>=3)||best(['#FFFFFF','#000000'],worst);
   text=choose(explicit,fill,[p.ink,p.cream,'#000000','#FFFFFF']);
 }
 return {text,fill,shade,alpha,worst,contrast:contrast(text,fill||worst)};
}
export function rgba(c,a){return 'rgba('+rgb(c).join(',')+','+a+')';}
export function captionScrim(g,lines,style,h,w){
 // Group actual line ink boxes into top/bottom bands; opacity plateau covers
 // ink, motion offsets and glow. Fade outside the text, not across its glyphs.
 const bounds=[];
 for(const l of lines){
   const lo=Math.max(0,l.y-l.up-62),hi=Math.min(h,l.y+l.dn+62);
   if(Number.isFinite(lo)&&Number.isFinite(hi)&&hi>lo)bounds.push([lo,hi]);
 }
 bounds.sort((a,b)=>a[0]-b[0]);const merged=[];
 for(const a of bounds){const b=merged.at(-1);if(b&&a[0]<=b[1]+140)b[1]=Math.max(b[1],a[1]);else merged.push(a.slice());}
 g.save();
 for(const [lo,hi] of merged){
   const a=Math.max(0,lo-145),b=Math.min(h,hi+145),r=g.createLinearGradient(0,a,0,b),span=Math.max(1,b-a);
   r.addColorStop(0,rgba(style.shade,a===lo?style.alpha:0));
   r.addColorStop((lo-a)/span,rgba(style.shade,style.alpha));r.addColorStop((hi-a)/span,rgba(style.shade,style.alpha));
   r.addColorStop(1,rgba(style.shade,b===hi?style.alpha:0));g.fillStyle=r;g.fillRect(0,a,w,b-a);
 }
 g.restore();
}


// Choose caption ink from the pixels actually beneath its current glyph box.
// Two luminance quantiles avoid letting one specular pixel or one deep shadow
// dominate the decision. Candidate is selected for the strongest worst-case
// contrast across the sampled local image, not a project/background preset.
export function pixelContrastColor(imageData,candidates=['#FFFFFF','#000000']){
 const d=imageData?.data,w=imageData?.width,h=imageData?.height;
 if(!d||!w||!h||d.length<w*h*4)return candidates[0]||'#FFFFFF';
 const values=[];
 const step=Math.max(1,Math.floor(Math.sqrt((w*h)/1800)));
 for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
  const i=(y*w+x)*4,a=d[i+3]/255;
  const r=d[i]*a+255*(1-a),g=d[i+1]*a+255*(1-a),b=d[i+2]*a+255*(1-a);
  const lin=[r,g,b].map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
  values.push(lin[0]*.2126+lin[1]*.7152+lin[2]*.0722);
 }
 if(!values.length)return candidates[0]||'#FFFFFF';
 values.sort((a,b)=>a-b);
 const at=p=>values[Math.min(values.length-1,Math.floor((values.length-1)*p))];
 const lo=at(.12),hi=at(.88);
 const score=c=>{if(!validHex(c))return -1;const l=luminance(c);return Math.min((Math.max(l,lo)+.05)/(Math.min(l,lo)+.05),(Math.max(l,hi)+.05)/(Math.min(l,hi)+.05));};
 return candidates.filter(validHex).sort((a,b)=>score(b)-score(a))[0]||'#FFFFFF';
}
