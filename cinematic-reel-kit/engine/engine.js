// Data-driven film engine. Reads /project.json, optional /custom.js (extra props), draws any frame: frame(n) -> jpeg data URL
import {GW,GH,cl,lerp,out3,out5,io,back,mk,PAL} from './editing/geometry.js';
import {GRADES,paletteFor,captionStyle,captionScrim,pixelContrastColor} from './editing/color.js';
import {TRANSITIONS,transitionSpec,activeTransition,composite} from './editing/transitions.js';
import {SHOTS,LIGHTS} from './editing/camera.js';
import {MOTIONS,wordMotion} from './editing/text-motion.js';
import {OVERLAYS,LAYOUTS,SPEAKER_SHOTS,speakerMotion,brollFrame,drawBroll,decorativeOverlay,speakerComposite,textContrast} from './editing/composition.js';
import {validZone,selectZone,grid,placeGroups,activeGroup,sameZone,typographyPreset,wordTypography} from './editing/typography.js';
import {hasCard,cardGeometry,drawFramedCard,cardTransitionNeedsCut} from './editing/card-layout.js';
import {renderProfile,rasterSize,surface} from './render-profiles.js';
import {RenderLRU,memoryProfile,releaseCanvas} from './render-memory.js';
import {editorial as drawEditorialMotion} from './editorial-motion.js';
import {drawIllustration} from './illustrative.js';
import {STYLE as PORTRAIT_STYLE,HEAD_TOP as PORTRAIT_HEAD_TOP,portraitGeometry,portraitScale,portraitPlacement,portraitCentre,headExtent,neckLine,drawDisc,drawTicks,clipPortrait} from './editorial-portrait.js';
const W=1080,H=1920,J=await(await fetch('/project.json')).json(),A=J.auto||{};
const P=Object.assign({accent:'#A8431F',light:'#FF9A57',color:'#A03E1C',dark:'#0B0807',cream:'#F3EDDF',ink:'#0B0A08'},J.palette||{});P.accentText=P.accentText||P.accent;Object.assign(PAL,P);
const COLOR_V7=J.paletteMode==='auto_scene'||J.paletteMode==='brand'||J.editing?.version>=7||J.visualStyle==='cinematic_world';
const paletteLocked=J.paletteMode==='brand'||(J.paletteMode!=='auto_scene'&&Object.keys(J.palette||{}).length>0);
const themes=new WeakMap();
const themeFor=sc=>{if(!COLOR_V7)return P;if(!themes.has(sc))themes.set(sc,paletteFor(P,sc.grade,paletteLocked));return themes.get(sc);};
const dynamicBg=sc=>COLOR_V7||!!(sc.prop||sc.footage||sc.broll);
if(J.cover?.prop)J.cover.prop=resolveProp(J.cover.prop);
for(const s of J.scenes||[])if(s.prop)s.prop=resolveProp(s.prop);
const F=A.fps,TOTAL=A.total;
if(!Number.isFinite(F)||F<=0||!Number.isInteger(TOTAL)||TOTAL<1||!Array.isArray(A.segs)||!A.segs.length||!Array.isArray(J.scenes)||!J.scenes.length)throw new Error('Invalid project.json: initialize auto and add at least one scene');
const PROFILE=renderProfile(location.search),DRAFT=PROFILE.name!=='final',MEMORY=memoryProfile(location.search);
const layer=(w,h,options)=>{const c=document.createElement('canvas');surface(c,w,h,PROFILE,options);return c;};
window.RENDER_PROFILE=PROFILE;
if(J.keyFont==='brand'){const f=new FontFace('Brand',`url(/${J.brandFont})`,{weight:'100 900'});await f.load();document.fonts.add(f)}
const KEY={cairo:'Cairo',brand:'Brand'}[J.keyFont]||'Ruqaa',KS=KEY=='Ruqaa'?1:.86;
/* Phone apps cover the bottom of a reel with the caption and buttons: words stay above SAFE. "safe": false uses the whole frame. */
const SAFE=J.safe!==false,AR=/[\u0600-\u06FF]/,LAT=/[A-Za-z\u00C0-\u024F]/;
await Promise.all([300,400,600,700,800,900].flatMap(w=>[document.fonts.load(w+' 40px Cairo','ملف'),document.fonts.load(w+' 40px Cairo','Ab')]));await Promise.all(['Ruqaa','Naskh','Kufi'].map(font=>document.fonts.load('700 40px '+font,'رضا')));
const cv=document.getElementById('c'),X=surface(cv,W,H,PROFILE,{willReadFrequently:true});
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),ra=(h,a)=>`rgba(${rgb(h)},${a})`;
const lum=h=>{const[r,g,b]=rgb(h).map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return r*.2126+g*.7152+b*.0722},con=(a,b)=>{a=lum(a);b=lum(b);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
// Read the final composited source pixels directly beneath each caption word.
// No assumed scene colour or synthetic background participates in this choice.
const im=async(u,o)=>createImageBitmap(await(await fetch(u)).blob(),o);
let LG=null;if(J.logo!==false&&A.logo)LG={d:await im('/logo_dark.png',{resizeHeight:300,resizeQuality:'high'}),l:await im('/logo_light.png',{resizeHeight:300,resizeQuality:'high'})};if(LG){const r=await fetch('/logo_color.png');LG.c=r.ok?await createImageBitmap(await r.blob(),{resizeHeight:300,resizeQuality:'high'}):LG.d}
const out=s=>{for(const[a,b,o]of A.segs){if(s*F<b)return(o+Math.max(0,s*F-a))/F}return A.speech/F};
const src=t=>{const n=t*F;for(const[a,b,o]of A.segs)if(n<o+b-a)return a+Math.max(0,n-o);const e=A.segs.at(-1);return e[1]+(n-A.speech)};
/* ---- text ---- */
const ROLE={small:{k:400,s:100},mid:{k:900,s:165,font:'Cairo'},key:{k:900,s:235},huge:{k:900,s:330},accent:{k:900,s:235,ac:1},emph_size:{k:900,s:330,font:'Cairo'},emph_font:{k:900,s:330,font:'Ruqaa'},emph_colour:{k:900,s:235,ac:1,font:'Cairo'},pill:{k:900,s:145,pill:1}};
/* A role may name its own family (mid is Cairo, the emphasis is Ruqaa); otherwise
   the heavy roles follow the project's key font, as upstream does. */
const fnt=(k,s,family)=>{const f=family||(k>700?KEY:'Cairo');return k>700?`${f=='Ruqaa'?700:900} ${s}px ${f}, Cairo`:`${k} ${s}px ${f}, Cairo`};
function parse(l,bg,sceneStart=0,sceneMotion='classic',sc={}){const r=ROLE[l.role||'key']||ROLE.key;const ws=l.t.trim().split(/\s+/).map(q=>{const i=q.lastIndexOf('@');return{t:(i<0?q:q.slice(0,i)).replaceAll('_',' '),at:i<0?null:out(+q.slice(i+1))}});let last=null;for(const w of ws){if(w.at==null)w.at=last??sceneStart;last=w.at}
 const s0=(l.s||r.s)*(r.k>700?KS:1);X.save();X.direction='rtl';X.font=fnt(r.k,s0,r.font);let s=s0;const sp=.24;let ms=ws.map(w=>X.measureText(w.t).width),tot=ms.reduce((a,b)=>a+b,0)+sp*s*(ws.length-1);const mx=l.max||920;if(tot>mx){const f=mx/tot;s*=f;ms=ms.map(m=>m*f);tot=mx}X.font=fnt(r.k,s,r.font);let up=0,dn=0;for(const w of ws){const m=X.measureText(w.t);up=Math.max(up,m.actualBoundingBoxAscent);dn=Math.max(dn,m.actualBoundingBoxDescent)}X.restore();
 if(r.pill){up+=s*.13;dn+=s*.13}
 let c,glow=null,pc=null;const dark=bg=='dark';if(r.pill){pc=l.pill||(bg=='color'?(con(P.ink,P.color)>3?P.ink:P.second&&con(P.second,P.color)>2?P.second:P.cream):[P.second,P.accent,P.light].find(c=>c&&con(c,dark?P.dark:P.cream)>(dark?1.8:1.35))||P.accentText);c=con(pc,P.ink)>con(pc,'#F8F2E6')?P.ink:'#F8F2E6'}else if(r.ac){c=bg=='color'?P.onColor||(con(P.ink,P.color)>=3?P.ink:P.light):dark?P.light:P.accentText;glow=dark?ra(P.light,.5):null}else{c=bg=='cream'?P.ink:bg=='color'?P.colorText||'#fff':'#fff';glow=dark&&r.k>700?'rgba(255,255,255,.3)':null}
 return{ws,s,ms,tot,up,dn,role:l.role||'',font:r.font,motion:l.motion||sceneMotion,k:r.k,rtl:J.dir?J.dir=='rtl':AR.test(l.t),c,glow,pc,slot:l.slot||'top',group:l.group||0,off:l.out!=null?out(l.out):null,strike:l.strike!=null?out(l.strike):null}}
/* Real ink-box stacking: lines can never touch. Returns the free band left for the prop. */
const TOP0=SAFE?(J.source?262:238):212,GAP=26,BOT0=SAFE?1590:1800,FT=SAFE?1050:1130,FB=SAFE?1590:1760;
/* Word order as a reader sees it, listed from the line's start edge. English words inside an Arabic line keep their own left-to-right order, and the other way round. */
function order(ws,rtl){const k=ws.map(w=>AR.test(w.t)?'a':LAT.test(w.t)?'l':/\d/.test(w.t)?'n':'');for(let i=0;i<k.length;i++)if(k[i]=='n'||k[i]=='')k[i]=i&&k[i-1]=='l'&&(k[i]=='n'||k[i+1]=='l')?'l':rtl?'a':(i?k[i-1]:'l');
 const o=[],other=rtl?'l':'a';for(let i=0;i<ws.length;){if(k[i]!=other){o.push(i++);continue}let j=i;while(j<ws.length&&k[j]==other)j++;for(let q=j-1;q>=i;q--)o.push(q);i=j}return o}
const adaptive=sc=>J.typography?.mode==='adaptive'&&!sc.cover&&!sc.outro&&(sc.lines||[]).length>0&&(sc.lines||[]).every(l=>l.typography===9);
function adaptiveGroups(sc){
 const groups=new Map(),preset=typographyPreset(sc.typographyStyle,sc._index??0);X.save();X.textAlign='center';X.textBaseline='alphabetic';
 // V10.2 portrait captions read as a thin lead-in line and one large accent
 // sentence. The hierarchy is per caption group: inside a group the last line
 // is the sentence, anything above it is the lead-in.
 const portrait=sc.visualStyle===PORTRAIT_STYLE;
 for(const [li,l] of sc.lines.entries()){
  const tier=portrait?((sc.lines[li+1]?.group===l.group)?'kicker':'sentence'):null;
  const size=l.s||112,ws=l.t.trim().split(/\s+/).map((q,i)=>{
   const at=q.lastIndexOf('@'),t=(at<0?q:q.slice(0,at)).replaceAll('_',' ').replaceAll('＠','@').replaceAll('＿','_'),focus=l.emphasis===i;
   let {px,font,weight,accent,reveal,pulse}=wordTypography(preset,focus,t,size,J.keyFont==='brand');
   // V10.2 editorial portrait hierarchy: a thin lead-in line above one large
   // accent sentence. Only size, weight and the palette accent change; the
   // spoken words, their order and their timings are untouched.
   if(tier==='kicker'){px=Math.round(px*.58);weight=400;accent=false;reveal=Math.max(reveal,.11)}
   else if(tier==='sentence'){px=Math.round(px*1.42);weight=900;accent=true}
   X.direction=AR.test(t)?'rtl':'ltr';X.font=weight+' '+px+'px '+font+', Cairo';const m=X.measureText(t);
   // Symmetric ink-safe advance with space for a very small focus pulse.
   const w=Math.max(m.width,2*Math.max(m.actualBoundingBoxLeft,m.actualBoundingBoxRight))*(focus?1.035:1);
   return {t,at:at<0?sc._t:out(+q.slice(at+1)),focus,px,font,weight,accent,reveal,pulse,w,up:Math.max(px*.64,m.actualBoundingBoxAscent)*1.04,dn:Math.max(px*.23,m.actualBoundingBoxDescent)*1.04};
  });
  const gap=size*preset.wordGap,tot=ws.reduce((a,w)=>a+w.w,0)+gap*Math.max(0,ws.length-1),up=Math.max(...ws.map(w=>w.up)),dn=Math.max(...ws.map(w=>w.dn));
  const line={ws,tot,up,dn,gap,rtl:J.dir?J.dir==='rtl':AR.test(l.t),motion:'quiet_reveal',k:700,s:size,group:l.group||0,off:l.out==null?null:out(l.out)};
  const key=l.group||0;if(!groups.has(key))groups.set(key,{lines:[],start:ws[0].at,off:line.off,gap:preset.lineGap});
  groups.get(key).lines.push(line);
 }
 X.restore();
 return [...groups.values()].map(g=>({...g,width:Math.max(...g.lines.map(l=>l.tot)),height:g.lines.reduce((a,l)=>a+l.up+l.dn+g.gap,-g.gap)}));
}
function fullFaces(sc){
 if(sc.footage!=='full'||sc.composite)return [];
 const boxes=[],o=sc.full||J.full||{},d=sc._e-sc._t;
 for(const f of sc.captionFaces||[])for(const u of [0,d*.5,d]){
  const m=speakerMotion(sc.speakerShot,u,d),z=(o.scale||1)*(sc.speakerShot?m.zoom:1+Math.min(6,Math.max(0,u))*.012),dx=(o.x||0)+m.x,dy=o.y||0;
  const x=Math.min(0,Math.max(W-W*z,540-540*z+dx)),y=560-560*z+dy;
  boxes.push({x:x+f.x*W*z-75,y:y+f.y*H*z-95,w:f.w*W*z+150,h:f.h*H*z+190});
 }return boxes;
}
function zoneScene(sc){
 const v={...sc};
 if(hasCard(sc))v.cardBounds=(sc._card||cardGeometry(sc,CB,TOP0,BOT0)).bounds;
 if(sc.footage==='full'&&!sc.composite)v.fallbackCardBounds=cardGeometry({...sc,footage:'card'},CB,TOP0,BOT0).bounds;
 return v;
}
function layout(sc){const L=(sc.lines||[]).map(l=>parse(l,sc.bg,sc._t??0,sc.textMotion||'classic',sc));const warn=[];let t1=TOP0,b1=BOT0;const card=sc.footage=='card',full=sc.footage=='full',cut=sc.footage=='cutout',combo=LAYOUTS.includes(sc.composite);
 const G=[...new Set(L.map(l=>l.group))];
 for(const g of G){const T=L.filter(l=>l.group==g&&l.slot=='top'),B=L.filter(l=>l.group==g&&l.slot=='bottom');
  const fit=(A,room)=>{let h=A.reduce((a,l)=>a+l.up+l.dn+GAP,0);const f=Math.min(1,room/h);if(f<1){if(f<.72)warn.push(`text shrunk to ${Math.round(f*100)}%: shorten or split the scene`);for(const l of A){l.s*=f;l.up*=f;l.dn*=f;l.tot*=f;l.ms=l.ms.map(m=>m*f)}}};
  if(full){const A=[...T,...B];fit(A,FB-FT+(SAFE?0:20));let h=A.reduce((a,l)=>a+l.up+l.dn+GAP,-GAP),y=Math.min(FB,FT+Math.max(h,(FB-FT+h)/2))-h;for(const l of A){y+=l.up;l.y=y;y+=l.dn+GAP}t1=Math.min(t1==TOP0?9e3:t1,FT);continue}
  fit(T,combo?420:card?764-TOP0:cut?600:620);let y=TOP0+(card||cut?0:26);if(card&&!combo){const h=T.reduce((a,l)=>a+l.up+l.dn+GAP,-GAP);y=TOP0+Math.max(0,(764-TOP0-h)/2)}for(const l of T){y+=l.up;l.y=y;y+=l.dn+GAP}t1=Math.max(t1,y);
  fit(B,480);y=BOT0;for(const l of[...B].reverse()){y-=l.dn;l.y=y;y-=l.up+GAP}b1=Math.min(b1,y)}
 if(combo)b1=Math.min(b1,1120);
 return{L,t1,b1,warn}}
function drawText(g,L,t){for(const l of L){const ex=l.off!=null?io((t-l.off)/.3):0;if(ex>=1)continue;g.save();g.textAlign='center';g.textBaseline='alphabetic';g.font=fnt(l.k,l.s,l.font);const s=l.s,sg=l.rtl?-1:1,x0=540-sg*l.tot/2,O=l.o||(l.o=order(l.ws,l.rtl)),mid=[],end=[];{let x=0;for(const i of O){mid[i]=x0+sg*(x+l.ms[i]/2);x+=l.ms[i];end[i]=x;x+=s*.24}}
 l.ws.forEach((w,i)=>{const p=out3((t-w.at+.1)/.3),m=l.ms[i];if(p>0){g.save();g.direction=AR.test(w.t)||(l.rtl&&!LAT.test(w.t))?'rtl':'ltr';g.globalAlpha=Math.min(1,p*1.3)*(1-ex);const bl=(1-p)*22+ex*18;if(bl>.4)g.filter=`blur(${bl}px)`;const big=l.k>700,sc2=big&&!l.pc?lerp(1.16,1,p):1;g.translate(mid[i],l.y+(l.pc?0:(1-p)*(big?46:26))-ex*60);g.scale(sc2,sc2);if(l.glow&&bl<=.4){g.shadowColor=l.glow;g.shadowBlur=34}g.fillStyle=l.c;g.fillText(w.t,0,0);if(l.strike!=null){const q=out5((t-l.strike)/.35),W2=m+28;g.shadowBlur=0;g.fillStyle=P.accentText;g.fillRect(l.rtl?W2/2-W2*q:-W2/2,-s*.34,W2*q,s*.085)}g.restore()}});g.restore()}}

/* ---- V11.3 two-tier caption, ported from 5c66154 ----
   A light lead tier in Cairo above one display line in Aref Ruqaa, stretched with
   kashida to the caption band and filled with the gold ramp. Flat canvas only: it
   reads the scene's own caption zone, so it never lands on a card or leaves the band. */
const GOLD=[['#FBE7BC',0],['#F0C070',.34],['#D99A3C',.68],['#A96A1F',1]];
const GOLD_DEEP=[['#C88A2E',0],['#A96A1F',.4],['#7C4A12',.72],['#4E2C08',1]];
/* The display tier takes the reel's own accent, not a fixed gold: a light-to-deep
   ramp built from the palette, so every video carries its own colour. */
const mixc=(a,b,t)=>{const A=rgb(a),B=rgb(b);return `rgb(${Math.round(A[0]+(B[0]-A[0])*t)},${Math.round(A[1]+(B[1]-A[1])*t)},${Math.round(A[2]+(B[2]-A[2])*t)})`};
function accentRamp(pal,cream){
 if(J.displayRamp==='gold')return cream?GOLD_DEEP:GOLD;
 const base=cream?(pal.accentText||pal.accent):(pal.light||pal.accent);
 const deep=cream?pal.ink:'#000000';
 return [[mixc(base,'#FFFFFF',cream?.30:.42),0],[base,.44],[mixc(base,deep,.34),.74],[mixc(base,deep,.58),1]];
}
function kashidaFit(g,text,font,target){
 g.save();g.font=font;const base=g.measureText(text).width;g.restore();
 if(!isFinite(target)||target<=base)return text;
 const chars=[...text],gaps=[];
 for(let i=1;i<chars.length;i++){if(/\s/.test(chars[i])||/\s/.test(chars[i-1]))continue;if(/[\u0621\u0622\u0623\u0625\u0627\u062F\u0630\u0631\u0632\u0648\u0629]/.test(chars[i-1]))continue;gaps.push(i)}
 if(!gaps.length)return text;
 let out=chars.slice(),rounds=0;
 while(rounds<28){out=chars.slice();for(let r=0;r<=rounds;r++)for(const i of gaps)out.splice(i+r,'\u0640');
  g.save();g.font=font;const w=g.measureText(out.join('')).width;g.restore();
  if(w>=target)return out.join('');rounds++}
 return out.join('');
}
const emphOf=L=>(L||[]).find(l=>String(l.role||'').startsWith('emph'));
/* The display tier has to be readable on the picture it lands on, not just in the
   palette: sample the pixels actually behind the word and fall back to a light or
   dark ink when the palette accent cannot carry enough contrast. */
function relLum(r,g,b){const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)}
function ratio(a,b){const hi=Math.max(a,b),lo=Math.min(a,b);return (hi+.05)/(lo+.05)}
function bgLum(g,x0,y0,w,h){
 let sum=0,n=0;
 for(let i=0;i<5;i++)for(let j=0;j<3;j++){
  const x=Math.round(x0+w*(i+.5)/5),y=Math.round(y0+h*(j+.5)/3);
  if(x<0||y<0||x>=W||y>=H)continue;
  try{const d=g.getImageData(x,y,1,1).data;sum+=relLum(d[0],d[1],d[2]);n++}catch(_){}
 }
 return n?sum/n:.5;
}
function contrastInk(g,x0,y0,w,h,accent){
 const bg=bgLum(g,x0,y0,w,h);
 const cands=[['accent',accent,relLum(...rgb(accent))],['light','#FFF7E6',relLum(255,247,230)],['dark','#14100B',relLum(20,16,11)]];
 let best=cands[0],bestR=0;
 for(const c of cands){const r=ratio(c[2],bg);if(r>bestR+.001){best=c;bestR=r}}
 return {colour:best[1],ratio:+bestR.toFixed(2),bg:+bg.toFixed(3),pick:best[0]};
}
function drawTwoTier(g,sc,t){
 const L=sc._l&&sc._l.L;const disp=emphOf(L);if(!disp)return;
 const zone=(sc.captionZone&&sc.captionZone.h?sc.captionZone:sc._l.zone)||{x:84,y:TOP0,w:912,h:BOT0-TOP0};
 const lead=L.filter(l=>l!==disp&&l.role!=='emph');
 const t0=Math.min(...disp.ws.map(w=>w.at)),age=Math.max(0,t-t0);
 const settle=Math.min(1,age/.40),ease=1-(1-settle)**3,blur=(1-ease)*8;
 const alpha=disp.off!=null?Math.max(0,1-Math.max(0,t-disp.off)/.30):1;
 const showDisp=alpha>0;
 const txt=disp.ws.map(w=>w.t).join(' ');
 const maxW=Math.min(zone.w,900);
 // grow the display line until the stretched phrase fills the band, then stop
 let fs=96,stretched=txt,guard=0;
 const fsMax=Math.max(96,Math.min(168,Math.round(zone.h*.62)));
 while(guard++<8){const f=`700 ${fs}px Ruqaa, Cairo`;stretched=kashidaFit(g,txt,f,maxW*.9);
  g.save();g.font=f;const w=g.measureText(stretched).width;g.restore();
  if(w>=maxW*.86||fs>=fsMax)break;fs=Math.round(Math.min(fsMax,fs*1.12))}
 // Size the block from the display ink itself: measure the final font, then fit the
 // whole block (display ink + gap + lead stack) between the zone top and the card.
 const gap0=Math.round(Math.max(26,fs*.22));
 const leadSizes0=lead.map(l=>Math.round(Math.max(58,Math.min(76,l.s*.8))));
 const cardTop=sc._card?sc._card.rect.y-16:Infinity;
 // Graphic scenes draw their composition inside the caption zone, so the block goes
 // above it; card scenes stop above the card; everything else fills its band.
 const graphic=/infographic|illustration/.test(sc.visualStyle||'');
 const limit=graphic?Math.round(H*0.36):zone.y+zone.h-4;
 const bottom=Math.min(limit,cardTop);
 const top0=graphic?TOP0:zone.y;
 const avail=Math.max(120,bottom-top0);
 let k=1,fs2=fs,asc=fs*.8,desc=fs*.25,leadSizes=[];
 for(let it=0;it<4;it++){
  fs2=Math.round(fs*k);leadSizes=leadSizes0.map(v=>Math.round(v*k));
  asc=fs2*.8;desc=fs2*.25;
  try{g.save();g.font=`700 ${fs2}px Ruqaa, Cairo`;const m=g.measureText(stretched);
   if(isFinite(m.actualBoundingBoxAscent)&&m.actualBoundingBoxAscent>0)asc=m.actualBoundingBoxAscent;
   if(isFinite(m.actualBoundingBoxDescent))desc=Math.abs(m.actualBoundingBoxDescent);
   g.restore()}catch(_){}
  const leadStack=leadSizes.reduce((a,x)=>a+Math.round(x*1.35),0);
  const totalH=asc*1.45+Math.round(gap0*k)+leadStack;
  if(totalH<=avail)break;
  k=Math.max(.42,k*Math.min(.94,avail/totalH));
 }
 const gapK=Math.round(gap0*k);
 const baseY=Math.round(bottom-desc);
 const displayTop=Math.round(baseY-asc*1.45);
 let leadY=displayTop-gapK;
 for(let i=lead.length-1;i>=0;i--){
  const ld=lead[i],lfs=leadSizes[i];
  const ltxt=ld.ws.map(w=>w.t).join(' ');
  const lage=Math.max(0,t-(ld.ws[0]&&ld.ws[0].at!=null?ld.ws[0].at:t0));
  const p=Math.min(1,lage/.22);
  if(p<=0)continue;
  // A caption line is on screen only for its own spoken span: the pulse clears the
  // line that came before it, so a scene never stacks five or six lines at once.
  if(ld.off!=null&&t>ld.off)continue;
  g.save();g.textAlign='center';g.textBaseline='alphabetic';g.direction='rtl';
  g.font=`600 ${lfs}px Cairo, Naskh`;
  g.globalAlpha=p;g.fillStyle=sc.bg==='cream'?'rgba(30,22,14,.9)':'rgba(255,255,255,.95)';
  if(blur>3.4)g.filter=`blur(${Math.max(0,blur-3)}px)`;
  g.fillText(ltxt,540,leadY);g.restore();
  leadY-=Math.round(lfs*1.35);
 }
 let inkPick=null;
 if(showDisp){
 g.save();g.textAlign='center';g.textBaseline='alphabetic';g.direction='rtl';
 g.font=`700 ${fs2}px Ruqaa, Cairo`;
 if(blur>.4)g.filter=`blur(${blur}px)`;
 g.globalAlpha=alpha*ease;
 const ramp=accentRamp(P,sc.bg==='cream');
 // Contrast is measured against the picture under the word, then the tier picks
 // whichever of accent / light / dark actually reads there.
 const dispW=Math.min(maxW,Math.max(200,g.measureText(stretched).width||maxW));
 inkPick=contrastInk(g,540-dispW/2,displayTop,dispW,Math.max(24,baseY-displayTop),ramp[0][0]);
 const grad=g.createLinearGradient(0,displayTop,0,baseY+desc);
 if(inkPick.pick==='accent'){for(const [c,o] of ramp)grad.addColorStop(o,c)}else{grad.addColorStop(0,inkPick.colour);grad.addColorStop(1,inkPick.colour)}
 g.shadowColor=sc.bg==='cream'?'rgba(90,54,10,.35)':'rgba(246,196,116,.55)';
 g.shadowBlur=sc.bg==='cream'?16:32;
 g.translate(540,baseY);g.scale(1.05-0.05*ease,1.05-0.05*ease);
 g.fillStyle=grad;g.fillText(stretched,0,0);g.restore();
 }
 sc._tier={ink:inkPick,top:Math.round(displayTop-asc*0),displayTop:Math.round(displayTop),baseY,asc:Math.round(asc),blockTop:Math.round(leadY),zone:{y:zone.y,h:zone.h},k:+k.toFixed(2)};
}
/* ---- backgrounds ---- */
const noise=[0,1,2,3].map(index=>{const n=mk(540,960),q=n.getContext('2d'),d=q.createImageData(540,960);let seed=7919+index*1777;for(let i=0;i<d.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=seed>>>24;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}q.putImageData(d,0,0);return n}),BG=new RenderLRU(MEMORY.backgrounds,releaseCanvas);
function bg(g,m,p=P){const cache=m+':'+p[m]+':'+p.accent+':'+p.light;if(!BG.has(cache)){const b=layer(W,H),q=b.getContext('2d');q.fillStyle=p[m];q.fillRect(0,0,W,H);const r=q.createRadialGradient(540,m=='dark'?1050:820,80,540,960,1250);if(m=='dark'){r.addColorStop(0,ra(p.accent,.36));r.addColorStop(.5,ra(p.accent,.13));r.addColorStop(1,'rgba(0,0,0,.6)')}else{r.addColorStop(0,m=='color'?ra(p.light,.28):'rgba(255,255,255,.35)');r.addColorStop(.55,'rgba(255,255,255,0)');r.addColorStop(1,m=='color'?'rgba(0,0,0,.28)':'rgba(120,95,50,.28)')}q.fillStyle=r;q.fillRect(0,0,W,H);BG.set(cache,b)}g.drawImage(BG.get(cache),0,0,W,H)}
function beam(g,t,y1,a){g.save();g.globalCompositeOperation='screen';const[r,q,b]=rgb(P.light).map(v=>Math.round(v*.45+140));for(let i=0;i<5;i++){const x=540+(i-2)*26,s=60+i*13,z=g.createLinearGradient(0,-50,0,y1);z.addColorStop(0,`rgba(${r},${q},${b},${a*(.13+.03*Math.sin(t*2+i*2))})`);z.addColorStop(1,`rgba(${r},${q},${b},0)`);g.fillStyle=z;g.beginPath();g.moveTo(x-14,-50);g.lineTo(x+14,-50);g.lineTo(x+(i-2)*90+s*2.4,y1);g.lineTo(x+(i-2)*90-s*2.4,y1);g.fill()}g.restore()}
function halo(g,y,r,a){if(a<=.01)return;g.save();g.globalCompositeOperation='screen';const q=g.createRadialGradient(540,y,10,540,y,r),c=rgb(P.light).map(v=>Math.round(v*.6+100));q.addColorStop(0,`rgba(${c},${a})`);q.addColorStop(1,`rgba(${c},0)`);g.fillStyle=q;g.fillRect(0,0,W,H);g.restore()}
/* ---- footage ---- */
const pc=new RenderLRU(MEMORY.footage,b=>b.close());async function load(d,n){n=Math.max(0,Math.min(A.frames-1,Math.round(n)));const k=d+n;if(!pc.has(k)){pc.set(k,await im(`/${d}/${n}.${d=='p'?'webp':'jpg'}`));}}
const get=(d,n)=>pc.get(d+Math.max(0,Math.min(A.frames-1,Math.round(n))));
const BC=new RenderLRU(MEMORY.broll,b=>b.close()),BA=J.brollAssets||{};
const bn=(s,t)=>brollFrame(BA[s.broll],t,s._t);
const bk=(s,t)=>s.broll+'/'+bn(s,t);
async function loadBroll(s,t){
  if(!s.broll||!BA[s.broll]||!(/^[a-z][a-z0-9_-]{0,47}$/).test(s.broll))return;
  const key=bk(s,t);
  if(!BC.has(key)){BC.set(key,await im('/broll/'+key+'.jpg'));}
}
let HD=null;if(J.scenes.some(s=>s.footage=='cutout'||s.footage==='full')){try{HD=await(await fetch('/head.json')).json()}catch(_){HD=null}}
/* The picture moves in a little on the scene's key word, like a cameraman reacting to it. */
function punch(sc,u){if(sc.punch===false||J.punch===false)return 1;if(sc._p===undefined){const l=sc._l.L.find(l=>l.k>700&&!l.group)||null,at=typeof sc.punch=='number'?out(sc.punch):l?l.ws[0].at:null;sc._p=at==null||at-sc._t<.35?null:at-sc._t}return sc._p==null?1:1+(J.calm?.035*io((u-sc._p)/1.1):.075*out5((u-sc._p+.05)/.4))}
function full(g,b,u,sc,p=P){const o=sc.full||J.full||{},m=speakerMotion(sc.speakerShot,u,sc._e-sc._t),z=(o.scale||1)*(sc.speakerShot?m.zoom:1+Math.min(6,Math.max(0,u))*.012)*punch(sc,u),dy=o.y||0,dx=(o.x||0)+m.x;g.fillStyle=p.dark;g.fillRect(0,0,W,H);g.imageSmoothingQuality='high';g.drawImage(b,Math.min(0,Math.max(W-W*z,540-540*z+dx)),560-560*z+dy,W*z,H*z);const d=rgb(p.dark);
 // Caption backdrop: it starts under the measured head position, so the darkening
 // never crosses his face or chest; it is a caption backdrop, not filler.
 const headTop=HD?HD[Math.max(0,Math.min(HD.length-1,Math.round(sc._n||0)))][1]:null;
 const faceBottom=headTop!=null?headTop+0.34*H:null;
 // Anchored at the bottom edge and shallow: it rises only as far as the caption
 // band needs, and never past the measured head.
 const capTop=(sc._l&&sc._l.t1)||FT;
 let D0=Math.min(capTop-40,H-300);D0=Math.max(D0,H*0.56);
 if(faceBottom!=null)D0=Math.max(D0,faceBottom+24);
 let r=g.createLinearGradient(0,D0,0,H);r.addColorStop(0,`rgba(${d},0)`);r.addColorStop(.30,`rgba(${d},.55)`);r.addColorStop(.62,`rgba(${d},.88)`);r.addColorStop(1,`rgba(${d},.98)`);g.fillStyle=r;g.fillRect(0,D0,W,H-D0);r=g.createLinearGradient(0,0,0,300);r.addColorStop(0,`rgba(${d},.85)`);r.addColorStop(.6,`rgba(${d},.5)`);r.addColorStop(1,`rgba(${d},0)`);g.fillStyle=r;g.fillRect(0,0,W,300)}
const back2=(m,p=P)=>con(p.accent,m=='dark'?p.dark:p.cream)>1.3?p.accent:m=='dark'?p.light:p.accentText;
const CB=A.card||[0,60,1080,1150];
function card(g,b,u,m,sc,p=P){
 const geo=sc._card||cardGeometry({},CB,TOP0,BOT0),fixed=adaptive(sc);
 const e=fixed||sc.speakerShot?1:out5((u+.12)/.55),o=fixed?geo.lip:26*out5((u-.1)/.5);
 const z=(sc.speakerShot?1+(speakerMotion(sc.speakerShot,u,sc._e-sc._t).zoom-1)*.45:1+cl(u,0,6)*.008)*punch(sc,u);
 drawFramedCard(g,b,geo,CB,{e,o,z,backing:m=='color'?p.cream:back2(m,p),shadow:m=='dark'?ra(p.light,.35):'rgba(15,10,6,.42)',shadowY:m=='dark'?0:24,stroke:m=='dark'?ra(p.light,.7):'rgba(255,255,255,.75)'});
}
/* V10.2 editorial portrait: the real prepared cutout masked into a filled
   accent disc, with measured ticks on that disc's own circumference. Nothing
   decorative floats on its own: the disc holds the person, the ticks describe
   the disc. Colours are the scene palette, never literals. */
function portraitHeadWidth(b,headY){
 try{
  const cw=270,ch=480,c=document.createElement('canvas');c.width=cw;c.height=ch;
  const q=c.getContext('2d',{willReadFrequently:true});q.clearRect(0,0,cw,ch);q.drawImage(b,0,0,cw,ch);
  const r=headExtent(q.getImageData(0,0,cw,ch).data,cw,ch,headY,H);
  return r.width?r.width*(W/cw):0;
 }catch(_){return 0}
}
function portraitOf(sc,n,b){
 if(sc._portrait)return sc._portrait;
 const h=HD[Math.max(0,Math.min(HD.length-1,Math.round(n)))];
 const headTop=Number.isFinite(sc.headTop)?sc.headTop:PORTRAIT_HEAD_TOP;
 const geo=portraitGeometry({headTop,cx:h[0],W,H});
 const headW=portraitHeadWidth(b,h[1])||W*.19;
 const s=portraitScale(headW,geo.r,sc.portraitFill||.46);
 const at=portraitPlacement(geo,h[0],h[1],s,W);
 const cx=portraitCentre(geo,at.ox+h[0]*s,W);
 const fixed={...geo,cx};
 sc._portrait={...fixed,s,ox:at.ox,oy:at.oy,neckY:neckLine(fixed,headW*s)};
 return sc._portrait;
}
function cutoutPortrait(g,b,n,sc,p){
 const geo=portraitOf(sc,n,b);
 drawDisc(g,geo,p);
 // Ticks belong to the disc, behind the speaker: drawn before the portrait so
 // they are only visible against the page and the disc, never over his body.
 drawTicks(g,geo,p,{count:sc.portraitTicks||72,major:sc.portraitMajor||6});
 // The head is contained by the disc; below the neck the real body is drawn
 // free so the shoulders and chest come out of the circle, as in the source look.
 const mono=!!(sc.portraitMono??J.portraitMono);
 clipPortrait(g,geo,()=>{
  g.imageSmoothingQuality='high';
  if(mono)g.filter='grayscale(1)';
  g.drawImage(b,geo.ox,geo.oy,W*geo.s,H*geo.s);
  if(mono)g.filter='none';
 },{neckY:geo.neckY});
}
function cutout(g,b,n,u,m,sc,p=P){
 if(sc.visualStyle===PORTRAIT_STYLE){cutoutPortrait(g,b,n,sc,p);return}const h=HD[Math.max(0,Math.min(HD.length-1,Math.round(n)))],s=sc.scale||A.cutScale||1.18,top=sc.headTop||880;let ox=Math.min(0,Math.max(W-W*s,540-h[0]*s)),oy=Math.min(top-HD[Math.max(0,Math.min(HD.length-1,Math.round(sc._n??src(sc._t))))][1]*s,0+top);if(1920*s+oy<1920)oy=1920-1920*s;if(m!='dark'){g.fillStyle=m=='color'?p.cream:back2(m,p);g.beginPath();g.arc(ox+h[0]*s,oy+h[1]*s+400,Math.max(0,400*back((u+.12)/.5)),0,7);g.fill();g.drawImage(b,ox,oy,W*s,H*s)}else{const q=cutout.c||(cutout.c=layer(W,H)),z=q.getContext('2d');z.globalCompositeOperation='copy';z.drawImage(b,ox,oy,W*s,H*s);z.globalCompositeOperation='destination-in';const r=z.createLinearGradient(0,1500,0,1860);r.addColorStop(0,'#000');r.addColorStop(1,'rgba(0,0,0,0)');z.fillStyle=r;z.fillRect(0,0,W,H);g.drawImage(q,0,0,W,H)}}
/* ---- props ---- */
// Explicit transitions clamp a neighbouring scene to the same exact time for
// several frames. Reuse ONLY that exact 3D raster, never approximate motion.
const boundaryRasters=new Map();
/* ---- scenes ---- */
const SC=J.scenes.map((s,i)=>({bg:'cream',tr:J.calm?'f':['u','l','u','z'][i%4],...s}));SC.forEach((s,i)=>s._t=i?out(s.at):0);if(J.outro){const o=J.outro,s0=(A.speech+Math.round((A.tail||0)*F))/F;SC.push({bg:o.bg||'dark',tr:J.calm?'f':'z',outro:o,at:0,_t:s0,lines:[]})}
SC.forEach((s,i)=>{
 s._index=i;s._e=SC[i+1]?SC[i+1]._t:TOTAL/F;
 if(adaptive(s)&&hasCard(s))s._card=cardGeometry(s,CB,TOP0,BOT0);
 s._l=layout(s);
 // The caption band never crosses the card: the block has to sit above it, so the
 // band is trimmed to the card's own top edge here, once, for every project.
 if(s._card&&s._l.zone){const ct=s._card.rect&&s._card.rect.y;
  if(ct){const z=s._l.zone,bottom=Math.min(z.y+z.h,ct-8),h=Math.max(180,bottom-z.y);
   s._l.zone={...z,y:Math.min(z.y,bottom-h),h}}}
});
SC.forEach((s,i)=>{
 const prev=SC[i-1];
 if(prev&&(s._card||prev._card)){
  // A moving transition can move the framed card INTO the fixed caption band;
  // a stationary dissolve is fine only when neither card overlaps either
  // active caption band. Preserve all transitions between non-card scenes.
  const type=typeof s.transition==='string'?s.transition:s.transition?.type;
  // V11 keeps captions in the source band, so that band is the keep-out the
  // card must not travel into.
  const band={x:60,y:TOP0,w:960,h:BOT0-TOP0};
  if(cardTransitionNeedsCut(type,prev._card?.bounds,prev._l.zone||band,s._card?.bounds,s._l.zone||band)){
   s.transition={type:'hard_cut'};s._cardTransitionCut=true;
  }
 }
 s._transition=transitionSpec(s,prev);
});
const DIR={cutout:'p',card:'q',full:'q'};
function endcard(g,t,u,o,bg){const S=(x,d=.5)=>out5((u-x)/d);let y=760;const ink=bg=='cream'?P.ink:bg=='color'?P.colorText||'#fff':'#fff';halo(g,820,760,bg=='dark'?.16*S(.05,.8):0);if(LG){const l=bg=='cream'?LG.l:bg=='color'?LG.c:LG.d,k=Math.min(620/l.width,430/l.height)*lerp(.82,1,S(.05,.7)),p=S(.05);g.save();g.globalAlpha=p;if(p<.9)g.filter=`blur(${(1-p)*20}px)`;g.imageSmoothingQuality='high';g.drawImage(l,540-l.width*k/2,y-l.height*k/2,l.width*k,l.height*k);g.restore();y+=Math.min(620/l.width,430/l.height)*l.height/2+70}
 g.save();g.textAlign='center';g.textBaseline='middle';const one=(tx,z,x0,col,box)=>{if(!tx)return;const p=S(x0);g.font=fnt(900,z);let w=g.measureText(tx).width;if(w>860){z*=860/w;g.font=fnt(900,z);w=860}y+=z*.75;if(p>0){g.save();g.globalAlpha=p;g.translate(540,y+(1-p)*50);g.direction=AR.test(tx)?'rtl':'ltr';if(box){g.fillStyle=box;g.beginPath();g.roundRect(-w/2-34,-z*.78,w+68,z*1.56,z*.3);g.fill()}g.fillStyle=col;g.fillText(tx,0,z*.05);g.restore()}y+=z*.95+22};
 const pl=bg=='color'?P.ink:[P.second,P.accent,P.light].find(c=>c&&con(c,bg=='cream'?P.cream:P.dark)>1.8)||P.light;one(o.cta,104,.3,ink);one(o.handle,60,.5,con(pl,P.ink)>con(pl,'#F8F2E6')?P.ink:'#F8F2E6',pl);g.restore()}
function scene(g,i,t,visualOnly=false,footageTime=t){
 const s=SC[i]||i,u=t-s._t,n=s._n??src(footageTime),combo=LAYOUTS.includes(s.composite);
 g.save();g.filter='none';g.globalAlpha=1;const theme=themeFor(s);bg(g,s.bg,theme);
 if(s.outro){endcard(g,t,u,s.outro,s.bg);g.restore();return;}
 const f=DIR[s.footage]&&get(DIR[s.footage],n),clip=s.broll&&BC.get(bk(s,t));
 if(clip)drawBroll(g,clip,W,H);
 if(s.beam&&!s.prop)beam(g,t,1700,1);
 if(!combo&&f){if(s.footage==='full')full(g,f,u,s,theme);else if(s.footage==='card')card(g,f,u,s.bg,s,theme);else cutout(g,f,n,u,s.bg,s,theme);}
 if(s.overlay)decorativeOverlay(g,s.overlay,t,W,H,theme.light);
 if(combo&&f){
   const head=HD?.[Math.max(0,Math.min(HD.length-1,Math.round(n)))];
   speakerComposite(g,f,s.composite,W,H,{head,light:theme.light,motion:speakerMotion(s.speakerShot,u,s._e-s._t),crop:CB,cardRect:s._card?.rect});
 }
 drawEditorialMotion(g,s,t,u,P);
 if(s.illustration)drawIllustration(g,s,u,W,H);
 g.restore();if(!visualOnly)overlay(g,s,t);
}
function overlay(g,s,t){if(s.outro)return;g.save();
 const right=J.logoCorner=='right',ly=SAFE?84:62;if(LG&&J.cornerLogo!==false){const l=s.bg=='cream'?LG.l:s.bg=='color'?LG.c:LG.d,h0=J.logoH||124,k=Math.min(h0/l.height,300/l.width),w=k*l.width,h=k*l.height;g.imageSmoothingQuality='high';g.drawImage(l,right?W-58-w:58,ly+(h0-h)/2,w,h)}
 if(J.source){g.direction='ltr';g.font='600 26px Cairo';g.fillStyle=s.bg=='cream'||(s.bg=='color'&&P.colorText==P.ink)?'rgba(11,10,8,.7)':'rgba(255,255,255,.78)';if(SAFE){g.textAlign=right?'right':'left';if(s.bg=='dark'){g.shadowColor='rgba(0,0,0,.8)';g.shadowBlur=8}g.fillText(J.source,right?W-62:62,LG?ly+(J.logoH||124)+40:ly+40);g.shadowBlur=0}else{g.textAlign='center';g.fillText(J.source,540,1880)}}drawTwoTier(g,s,t);g.restore()}
let a1,b1,ag,bgx,mx,mg;
const PRE=.16,POST=.26;
function transitionBuffers(legacy){
  if(!a1){a1=layer(W,H,{willReadFrequently:true});b1=layer(W,H,{willReadFrequently:true});ag=a1.getContext('2d');bgx=b1.getContext('2d');}
  if(legacy&&!mx){mx=layer(W,H,{willReadFrequently:true});mg=mx.getContext('2d');}
}
/* cover image: a still with its own words, "cover": {"at": 12.3, "bg":"dark", "footage":"full", "lines":[...]} */
window.cover=async()=>{const c={bg:'dark',tr:'u',lines:[],...J.cover,cover:1,punch:false,_q:J.cover.q??1.6};c._t=0;c._l=layout(c);for(const l of c._l.L){l.off=null;for(const w of l.ws)w.at=-9}const t=J.cover.u??2.5,keep=SC.length;SC.push(c);const d=DIR[c.footage],n=(c.at||0)*F;if(d)await load(d,n);if(c.broll)await loadBroll(c,t);c._n=n;X.save();scene(X,keep,t);X.restore();SC.pop();return{u:cv.toDataURL('image/jpeg',.95),warn:c._l.warn}};
window.TRANSITIONS=TRANSITIONS;window.SHOTS=SHOTS;window.MOTIONS=MOTIONS;window.TOTAL=TOTAL;
window.typographyPlan=async()=>{
 const c=document.createElement('canvas');c.width=54;c.height=96;const ctx=c.getContext('2d',{willReadFrequently:true}),result=[];
 for(let i=0;i<J.scenes.length;i++){
  const s=SC[i];if(!adaptive(s)){result.push(null);continue;}
  const v=zoneScene(s),frames=[],groups=adaptiveGroups(s),faces=fullFaces(s);
  if(hasCard(s)){const r=selectZone(v,[],groups,TOP0,BOT0,faces);result.push({...r,samples:0,faceBoxes:0});continue;}
  if(s.captionZoneLock&&validZone(s.captionZone,TOP0,BOT0)&&!faces.some(f=>s.captionZone.x<f.x+f.w&&s.captionZone.x+s.captionZone.w>f.x&&s.captionZone.y<f.y+f.h&&s.captionZone.y+s.captionZone.h>f.y)){result.push({zone:s.captionZone,locked:true,samples:0});continue;}
  if(s.broll||s.footage==='full'||s.footage==='cutout'){
   const times=[.16,.5,.84].map(f=>s._t+(s._e-s._t)*f);
   for(const move of (s.cameraMoves||[]).slice(0,2))times.push(cl(out(move.at)+.12,s._t,s._e-.01));
   for(const t of times.sort((a,b)=>a-b)){
    if(DIR[s.footage])await load(DIR[s.footage],src(t));if(s.broll)await loadBroll(s,t);
    scene(X,i,t,true,t);ctx.drawImage(cv,0,0,c.width,c.height);frames.push(grid(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height));
   }
  }
  const r=selectZone(v,frames,groups,TOP0,BOT0,faces);result.push({...r,samples:frames.length,faceBoxes:faces.length});
 }
 return result;
};
window.INFO=SC.map((s,i)=>({i:i+1,grade:s.grade||'',start:+s._t.toFixed(2),end:+s._e.toFixed(2),exactStart:s._t,exactEnd:s._e,footage:s.footage||(s.outro?'endcard':''),prop:s.prop||'',transition:s._transition?.type||(i?s.tr:(s.transition?.type||s.transition||"hard_cut")),transitionDuration:s._transition?+(s._transition.pre+s._transition.post).toFixed(3):i?.42:0,transitionBefore:s._transition?.pre??(i?.16:0),transitionAfter:s._transition?.post??(i?.26:0),camera:s.camera||'',broll:s.broll||'',composite:s.composite||'',overlay:s.overlay||'',speakerShot:s.speakerShot||'',visualStyle:s.visualStyle||'footage',captionZone:s._l.zone||null,cardBounds:s._card?.bounds||null,captionSide:s._l.cardSide||null,captionBlocks:s._l.adaptive?s._l.groups.map(g=>g.box):null,tier:s._tier||null,cardTransitionCut:!!s._cardTransitionCut,warn:[
  ...s._l.warn,...(s._transition&&!s._transition.valid?['unknown transition']:[]),...(s._transition&&!Number.isFinite(s._transition.requested)?['invalid transition duration']:[]),...(s.camera&&!SHOTS.includes(s.camera)?['unknown camera']:[]),...((s.cameraMoves||[]).some(m=>!SHOTS.includes(m.to)||!Number.isFinite(m.at)||out(m.at)<s._t||out(m.at)>=s._e)?['unknown camera or invalid camera move']:[]),...(s.lighting&&!LIGHTS.includes(s.lighting)?['unknown lighting']:[]),...(s._l.L.some(l=>!MOTIONS.includes(l.motion))?['unknown text motion']:[]),...(s._e<=s._t?['scene times are not increasing']:[]),...(s._e-s._t<.9?['scene shorter than 0.9s']:[]),
  ...(s.prop&&s.footage&&!LAYOUTS.includes(s.composite)?['scene has both footage and prop without composite']:[]),
  ...(s.broll&&(!BA[s.broll]||!(/^[a-z][a-z0-9_-]{0,47}$/).test(s.broll))?['unknown B-roll asset']:[]),
  ...(s.prop&&s.broll?['invalid composite: two backgrounds']:[]),
  ...(s.broll&&s.footage&&!LAYOUTS.includes(s.composite)?['invalid composite: B-roll and footage without layout']:[]),
  ...(s.composite&&(!LAYOUTS.includes(s.composite)||!(s.broll||s.prop)||s.footage!==(s.composite==='speaker_cutout'?'cutout':'card'))?['invalid composite layout']:[]),
  ...(s.overlay&&!OVERLAYS.includes(s.overlay)?['unknown overlay']:[]),...(!['footage','editorial_motion','infographic_motion','speaker_focus','hybrid','illustration',PORTRAIT_STYLE].includes(s.visualStyle||'footage')?['unknown visual style']:[]),...(s.visualStyle===PORTRAIT_STYLE&&s.footage!=='cutout'?['editorial_portrait needs the prepared cutout (prep_footage --cutout)']:[]),
  ...((s.cues||[]).some(c=>!Number.isFinite(c)||out(c)<s._t-.05||out(c)>=s._e)?['a cue is timed outside this scene']:[]),
  ...(s._l.L.flatMap(l=>l.ws).some(w=>!Number.isFinite(w.at)||w.at<s._t-.35||w.at>s._e)?['a word is timed outside this scene']:[])
]}));
window.frame=async n=>{const t=n/F;let i=SC.findLastIndex(s=>t>=s._t);if(i<0)i=0;let from=-1,to=i;const edit=activeTransition(SC,i,t);if(edit){from=edit.from;to=edit.to;}else if(i+1<SC.length&&!SC[i+1].transition&&t>=SC[i+1]._t-PRE){from=i;to=i+1}else if(i>0&&!SC[i].transition&&t<SC[i]._t+POST){from=i-1;to=i}
 for(const k of[from,to])if(k>=0&&!SC[k].outro){
  if(DIR[SC[k].footage])await load(DIR[SC[k].footage],src(t));
  const localT=edit?(k===from?Math.min(t,SC[k]._e-1/F):Math.max(t,SC[k]._t)):t;
  if(SC[k].broll)await loadBroll(SC[k],localT);
 }
 if(from>=0)transitionBuffers(!edit);
 X.save();X.globalAlpha=1;if(from<0)scene(X,to,t);else if(edit){scene(ag,from,Math.min(t,SC[from]._e-1/F),true,t);scene(bgx,to,Math.max(t,SC[to]._t),true,t);composite(X,a1,b1,W,H,edit.p,edit.spec,themeFor(SC[to]).light);overlay(X,SC[i],t);}else{scene(ag,from,t);scene(bgx,to,t);const s=SC[to],q=x=>io((x-s._t+PRE)/(PRE+POST)),M=s.tr==='f'?2:12,dt=.022;const gap=Math.abs(q(t+dt*.8)-q(t-dt*.8))/(M-1)*(s.tr=='l'?W:H),sq=Math.max(1,gap);let a2=a1,b2=b1;
  if(s.tr!=='z'&&s.tr!=='f'&&sq>1.5){const f=c=>{const v=s.tr=='u',m=mk(...rasterSize(v?W:Math.ceil(W/sq),v?Math.ceil(H/sq):H,PROFILE)),z=m.getContext('2d');z.imageSmoothingQuality='high';z.drawImage(c,0,0,m.width,m.height);return m};a2=f(a1);b2=f(b1)}X.fillStyle='#000';X.fillRect(0,0,W,H);X.imageSmoothingQuality='high';
  for(let k=0;k<M;k++){const p=q(t+(k/(M-1)-.5)*dt*1.6);X.globalAlpha=1/(k+1);if(s.tr==='f'){mg.globalAlpha=1;mg.drawImage(a1,0,0,W,H);mg.globalAlpha=p;mg.drawImage(b1,0,0,W,H);X.drawImage(mx,0,0,W,H);}else if(s.tr=='z'){mg.globalAlpha=1;const z1=1+p*1.1,zz=1.5-.5*p;mg.drawImage(a1,540-540*z1,960-960*z1,W*z1,H*z1);mg.globalAlpha=cl((p-.35)/.3);mg.drawImage(b1,540-540*zz,960-960*zz,W*zz,H*zz);X.drawImage(mx,0,0,W,H)}else if(s.tr=='l'){X.drawImage(a2,p*W,0,W+1,H);X.drawImage(b2,(p-1)*W,0,W+1,H)}else{X.drawImage(a2,0,-p*H,W,H+1);X.drawImage(b2,0,(1-p)*H,W,H+1)}}}
 X.globalAlpha=.055;X.globalCompositeOperation='overlay';X.drawImage(noise[n%4],0,0,W,H);X.restore();return cv.toDataURL('image/jpeg',PROFILE.jpeg)};
window.frames=async ns=>{const result=[];for(const n of ns)result.push(await window.frame(n));return result;};
window.RENDER_MEMORY=()=>({profile:MEMORY,footage:pc.size,broll:BC.size,backgrounds:BG.size,transitionBuffers:!!a1});
window.READY=1;
