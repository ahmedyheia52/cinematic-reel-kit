// Data-driven film engine. Reads /project.json, optional /custom.js (extra props), draws any frame: frame(n) -> jpeg data URL
import {THREE,R,GW,GH,cl,lerp,out3,out5,io,back,mk,PAL,configure3D,prepareScene} from './core3d.js';
import {PROPS,STORY_SCENES,STORY_CUES,WORLD_PROPS,resolveProp} from './props.js';
import {WORLD_PROFILES} from './world-profiles.js';
import {GRADES,paletteFor,captionStyle,captionScrim,pixelContrastColor} from './editing/color.js';
import {TRANSITIONS,transitionSpec,activeTransition,composite} from './editing/transitions.js';
import {SHOTS,LIGHTS,directCamera} from './editing/camera.js';
import {MOTIONS,wordMotion} from './editing/text-motion.js';
import {OVERLAYS,LAYOUTS,SPEAKER_SHOTS,speakerMotion,brollFrame,drawBroll,decorativeOverlay,speakerComposite,textContrast} from './editing/composition.js';
import {validZone,selectZone,grid,placeGroups,activeGroup,sameZone,typographyPreset,wordTypography} from './editing/typography.js';
import {hasCard,cardGeometry,drawFramedCard,cardTransitionNeedsCut} from './editing/card-layout.js';
import {renderProfile,rasterSize,surface} from './render-profiles.js';
import {RenderLRU,memoryProfile,releaseCanvas} from './render-memory.js';
import {editorial as drawEditorialMotion} from './editorial-motion.js';
import {STYLE as PORTRAIT_STYLE,HEAD_TOP as PORTRAIT_HEAD_TOP,portraitGeometry,portraitScale,portraitPlacement,portraitCentre,headExtent,neckLine,drawDisc,drawTicks,clipPortrait} from './editorial-portrait.js';
const W=1080,H=1920,J=await(await fetch('/project.json')).json(),A=J.auto||{};
const P=Object.assign({accent:'#A8431F',light:'#FF9A57',color:'#A03E1C',dark:'#0B0807',cream:'#F3EDDF',ink:'#0B0A08'},J.palette||{});P.accentText=P.accentText||P.accent;Object.assign(PAL,P);
const COLOR_V7=J.paletteMode==='auto_scene'||J.paletteMode==='brand'||J.editing?.version>=7||J.visualStyle==='cinematic_world';
const paletteLocked=J.paletteMode==='brand'||(J.paletteMode!=='auto_scene'&&Object.keys(J.palette||{}).length>0);
const themes=new WeakMap();
const themeFor=sc=>{if(!COLOR_V7)return P;if(!themes.has(sc))themes.set(sc,paletteFor(P,sc.grade||WORLD_PROFILES[resolveProp(sc.prop)]?.grade,paletteLocked));return themes.get(sc);};
const dynamicBg=sc=>COLOR_V7||!!(sc.prop||sc.footage||sc.broll);
if(J.cover?.prop)J.cover.prop=resolveProp(J.cover.prop);
for(const s of J.scenes||[])if(s.prop)s.prop=resolveProp(s.prop);
const F=A.fps,TOTAL=A.total;
if(!Number.isFinite(F)||F<=0||!Number.isInteger(TOTAL)||TOTAL<1||!Array.isArray(A.segs)||!A.segs.length||!Array.isArray(J.scenes)||!J.scenes.length)throw new Error('Invalid project.json: initialize auto and add at least one scene');
const PROFILE=renderProfile(location.search),DRAFT=PROFILE.name!=='final',MEMORY=memoryProfile(location.search);
configure3D(DRAFT?'draft':J.quality3d==='classic'?'classic':'cinematic',J.visualStyle||'classic_props');
const layer=(w,h,options)=>{const c=document.createElement('canvas');surface(c,w,h,PROFILE,options);return c;};
window.RENDER_PROFILE=PROFILE;
let customLoaded=false;try{const r=await fetch('/custom.js');if(r.ok){customLoaded=true;Object.assign(PROPS,(await import('/custom.js')).PROPS)}}catch(e){console.error('custom.js: '+e)}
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
function pixelInk(g,x,y,w,h,candidates){
 try{
  const left=Math.max(0,Math.floor(x)),top=Math.max(0,Math.floor(y));
  const right=Math.min(W,Math.ceil(x+w)),bottom=Math.min(H,Math.ceil(y+h));
  if(right<=left||bottom<=top)return candidates[0]||'#FFFFFF';
  return pixelContrastColor(g.getImageData(left,top,right-left,bottom-top),candidates);
 }catch(_){return candidates[0]||'#FFFFFF';}
}
const im=async(u,o)=>createImageBitmap(await(await fetch(u)).blob(),o);
let LG=null;if(J.logo!==false&&A.logo)LG={d:await im('/logo_dark.png',{resizeHeight:300,resizeQuality:'high'}),l:await im('/logo_light.png',{resizeHeight:300,resizeQuality:'high'})};if(LG){const r=await fetch('/logo_color.png');LG.c=r.ok?await createImageBitmap(await r.blob(),{resizeHeight:300,resizeQuality:'high'}):LG.d}
const out=s=>{for(const[a,b,o]of A.segs){if(s*F<b)return(o+Math.max(0,s*F-a))/F}return A.speech/F};
const src=t=>{const n=t*F;for(const[a,b,o]of A.segs)if(n<o+b-a)return a+Math.max(0,n-o);const e=A.segs.at(-1);return e[1]+(n-A.speech)};
/* ---- text ---- */
const ROLE={small:{k:400,s:100},mid:{k:900,s:165},key:{k:900,s:235},huge:{k:900,s:330},accent:{k:900,s:235,ac:1},pill:{k:900,s:145,pill:1}};
const fnt=(k,s)=>k>700?`${KEY=='Ruqaa'?700:900} ${s}px ${KEY}, Cairo`:`${k} ${s}px Cairo`;
function parse(l,bg,sceneStart=0,sceneMotion='classic',sc={}){const r=ROLE[l.role||'key']||ROLE.key;const ws=l.t.trim().split(/\s+/).map(q=>{const i=q.lastIndexOf('@');return{t:(i<0?q:q.slice(0,i)).replaceAll('_',' '),at:i<0?null:out(+q.slice(i+1))}});let last=null;for(const w of ws){if(w.at==null)w.at=last??sceneStart;last=w.at}
 const s0=(l.s||r.s)*(r.k>700?KS:1);X.save();X.direction='rtl';X.font=fnt(r.k,s0);let s=s0;const sp=.24;let ms=ws.map(w=>X.measureText(w.t).width),tot=ms.reduce((a,b)=>a+b,0)+sp*s*(ws.length-1);const mx=l.max||920;if(tot>mx){const f=mx/tot;s*=f;ms=ms.map(m=>m*f);tot=mx}X.font=fnt(r.k,s);let up=0,dn=0;for(const w of ws){const m=X.measureText(w.t);up=Math.max(up,m.actualBoundingBoxAscent);dn=Math.max(dn,m.actualBoundingBoxDescent)}X.restore();
 if(r.pill){up+=s*.13;dn+=s*.13}
 let c,glow=null,pc=null;const dark=bg=='dark';if(r.pill){pc=l.pill||(bg=='color'?(con(P.ink,P.color)>3?P.ink:P.second&&con(P.second,P.color)>2?P.second:P.cream):[P.second,P.accent,P.light].find(c=>c&&con(c,dark?P.dark:P.cream)>(dark?1.8:1.35))||P.accentText);c=con(pc,P.ink)>con(pc,'#F8F2E6')?P.ink:'#F8F2E6'}else if(r.ac){c=bg=='color'?P.onColor||(con(P.ink,P.color)>=3?P.ink:P.light):dark?P.light:P.accentText;glow=dark?ra(P.light,.5):null}else{c=bg=='cream'?P.ink:bg=='color'?P.colorText||'#fff':'#fff';glow=dark&&r.k>700?'rgba(255,255,255,.3)':null}
 if(COLOR_V7){const style=captionStyle(themeFor(sc),bg,r.pill?'pill':r.ac?'accent':'normal',l.c,l.pill,dynamicBg(sc));c=style.text;pc=style.fill;glow=null;}
 return{ws,s,ms,tot,up,dn,motion:l.motion||sceneMotion,k:r.k,rtl:J.dir?J.dir=='rtl':AR.test(l.t),c:COLOR_V7?c:l.c||c,glow,pc,slot:l.slot||'top',group:l.group||0,off:l.out!=null?out(l.out):null,strike:l.strike!=null?out(l.strike):null}}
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
 const v=sc.prop&&!worldMode(sc)?{...sc,visual:'prop'}:{...sc};
 if(hasCard(sc))v.cardBounds=(sc._card||cardGeometry(sc,CB,TOP0,BOT0)).bounds;
 if(sc.footage==='full'&&!sc.composite)v.fallbackCardBounds=cardGeometry({...sc,footage:'card'},CB,TOP0,BOT0).bounds;
 return v;
}
function adaptiveLayout(sc){
 const groups=adaptiveGroups(sc),v=zoneScene(sc),pick=selectZone(v,[],groups,TOP0,BOT0,fullFaces(sc));
 // Old V9 saved zones and even manual locks must never override actual card
 // geometry. Use the persisted zone only when it equals the current free band.
 const isCard=hasCard(sc),z=isCard?(sameZone(sc.captionZone,pick.zone)?sc.captionZone:pick.zone):validZone(sc.captionZone,TOP0,BOT0)?sc.captionZone:pick.zone;
 const placed=placeGroups(groups,z,isCard);
 const warn=[];if(placed.some(g=>g.scale<.70))warn.push('adaptive captions too small: split phrases or select wider free space');
 const legacyProp=sc.prop&&!worldMode(sc),below=isCard&&pick.side==='below';
 return {adaptive:true,card:isCard,cardSide:isCard?pick.side:null,groups:placed,L:placed.flatMap(g=>g.lines),zone:z,t1:legacyProp&&!below?z.y+z.h:TOP0,b1:legacyProp&&below?z.y:BOT0,warn};
}
function layout(sc){if(adaptive(sc))return adaptiveLayout(sc);const L=(sc.lines||[]).map(l=>parse(l,sc.bg,sc._t??0,sc.textMotion||'classic',sc));const warn=[];let t1=TOP0,b1=BOT0;const card=sc.footage=='card',full=sc.footage=='full',cut=sc.footage=='cutout',combo=LAYOUTS.includes(sc.composite);
 const G=[...new Set(L.map(l=>l.group))];
 for(const g of G){const T=L.filter(l=>l.group==g&&l.slot=='top'),B=L.filter(l=>l.group==g&&l.slot=='bottom');
  const fit=(A,room)=>{let h=A.reduce((a,l)=>a+l.up+l.dn+GAP,0);const f=Math.min(1,room/h);if(f<1){if(f<.72)warn.push(`text shrunk to ${Math.round(f*100)}%: shorten or split the scene`);for(const l of A){l.s*=f;l.up*=f;l.dn*=f;l.tot*=f;l.ms=l.ms.map(m=>m*f)}}};
  if(full){const A=[...T,...B];fit(A,FB-FT+(SAFE?0:20));let h=A.reduce((a,l)=>a+l.up+l.dn+GAP,-GAP),y=Math.min(FB,FT+Math.max(h,(FB-FT+h)/2))-h;for(const l of A){y+=l.up;l.y=y;y+=l.dn+GAP}t1=Math.min(t1==TOP0?9e3:t1,FT);continue}
  fit(T,combo?420:card?764-TOP0:cut?600:620);let y=TOP0+(card||cut?0:26);if(card&&!combo){const h=T.reduce((a,l)=>a+l.up+l.dn+GAP,-GAP);y=TOP0+Math.max(0,(764-TOP0-h)/2)}for(const l of T){y+=l.up;l.y=y;y+=l.dn+GAP}t1=Math.max(t1,y);
  fit(B,480);y=BOT0;for(const l of[...B].reverse()){y-=l.dn;l.y=y;y-=l.up+GAP}b1=Math.min(b1,y)}
 if(combo)b1=Math.min(b1,1120);
 if(sc.prop&&!worldMode(sc)&&b1-t1<(combo?290:560))warn.push(`only ${Math.round(b1-t1)}px left for the prop: use fewer or shorter lines`);
 return{L,t1,b1,warn}}
function drawText(g,L,t){for(const l of L){const ex=l.off!=null?io((t-l.off)/(l.motion==='classic'?.3:.12)):0;if(ex>=1)continue;g.save();g.textAlign='center';g.textBaseline='alphabetic';g.font=fnt(l.k,l.s);const s=l.s,sg=l.rtl?-1:1,x0=540-sg*l.tot/2,O=l.o||(l.o=order(l.ws,l.rtl)),mid=[],end=[];{let x=0;for(const i of O){mid[i]=x0+sg*(x+l.ms[i]/2);x+=l.ms[i];end[i]=x;x+=s*.24}}
 if(l.pc&&ex<1){const p=out5((t-Math.min(...l.ws.map(w=>w.at))+.06)/.4);if(p>0){let w=0,prev=0;O.forEach((i,k)=>{const d=Math.max(...O.slice(k).map(q=>out5((t-l.ws[q].at+.06)/.34)));w+=(end[i]-prev)*d;prev=end[i]});g.globalAlpha=1-ex;g.fillStyle=l.pc;g.beginPath();const a=x0-sg*s*.2,wd=w+s*.4*p;g.roundRect(l.rtl?a-wd:a,l.y-l.up,wd,l.up+l.dn,s*.12);g.fill();g.globalAlpha=1}}
 l.ws.forEach((w,i)=>{const m=l.ms[i],a=wordMotion(l.motion,t,w.at,l.k>700,!!l.pc);if(a.alpha>0){g.save();g.direction=AR.test(w.t)||(l.rtl&&!LAT.test(w.t))?'rtl':'ltr';g.globalAlpha=a.alpha*(1-ex);const bl=a.blur+ex*(l.motion==='classic'?18:4);if(bl>.4)g.filter=`blur(${bl}px)`;g.translate(mid[i]+a.x,l.y+a.y-ex*(l.motion==='classic'?60:12));g.scale(a.scale,a.scale);if(l.glow&&bl<=.4){g.shadowColor=l.glow;g.shadowBlur=34*a.glow}if(a.reveal<1){g.beginPath();g.rect(l.rtl?m/2-(m+12)*a.reveal:-m/2-6,-l.up-10,(m+12)*a.reveal,l.up+l.dn+20);g.clip();}g.fillStyle=pixelInk(g,mid[i]-m/2,l.y-l.up,m,l.up+l.dn,[l.c,P.light,P.cream,P.ink,'#FFFFFF','#000000']);g.fillText(w.t,0,0);if(l.strike!=null){const q=out5((t-l.strike)/.35),W2=m+28;g.shadowBlur=0;g.fillStyle=P.accentText;g.fillRect(l.rtl?W2/2-W2*q:-W2/2,-s*.34,W2*q,s*.085)}g.restore()}});g.restore()}}
/* ---- display caption: lead tier + kashida-stretched gold display tier ---- */
const GOLD=[['#FBE7BC',0],['#F0C070',.34],['#D99A3C',.68],['#A96A1F',1]];
const GOLD_DEEP=[['#C88A2E',0],['#A96A1F',.4],['#7C4A12',.72],['#4E2C08',1]];
function kashidaFit(g,text,font,target){
 g.save();g.font=font;const base=g.measureText(text).width;g.restore();
 if(!isFinite(target)||target<=base)return text;
 const chars=[...text];const gaps=[];
 for(let i=1;i<chars.length;i++){if(/\s/.test(chars[i])||/\s/.test(chars[i-1]))continue;if(/[\u0621\u0622\u0623\u0625\u0627\u062F\u0630\u0631\u0632\u0648\u0629]/.test(chars[i-1]))continue;gaps.push(i)}
 if(!gaps.length)return text;
 let out=chars.slice(),rounds=0;
 while(rounds<28){out=chars.slice();for(let r=0;r<=rounds;r++)for(const i of gaps)out.splice(i+r,'\u0640');const w=(()=>{g.save();g.font=font;const x=g.measureText(out.join('')).width;g.restore();return x})();if(w>=target)return out.join('');rounds++}
 return out.join('');
}
function drawDisplayCaption(g,sc,t,alpha){
 const l=sc._l&&sc._l.L;if(!l||!l.length)return;
 const lines=l.filter(x=>!x.group);if(!lines.length)return;
 const display=lines[lines.length-1],lead=lines.slice(0,-1);
 const t0=Math.min(...display.ws.map(w=>w.at)),age=Math.max(0,t-t0);
 const settle=cl(age/.40),ease=1-(1-settle)**3,blur=(1-ease)*8;
 const maxW=856,cx=540;
 const txt=display.ws.map(w=>w.t).join(' ');
 // Grow the display line until the kashida-stretched phrase spans the width.
 let fs=Math.round(cl(display.s*1.15,96,168)),stretched=txt,guard=0;
 while(guard++<6){
  const f=`700 ${fs}px Ruqaa, Cairo`;
  stretched=kashidaFit(g,txt,f,maxW);
  g.save();g.font=f;const w=g.measureText(stretched).width;g.restore();
  if(w>=maxW*.86||fs>=168)break;
  fs=Math.round(Math.min(168,fs*1.12));
 }
 const font=`700 ${fs}px Ruqaa, Cairo`;
 // Speaker scenes: the display line sits under the measured chin, never on the face.
 let baseY=Math.round(H*0.34);
 if(sc.footage==='full'){
  const ht=HD?HD[Math.max(0,Math.min(HD.length-1,Math.round(sc._n||0)))][1]:null;
  const chin=ht!=null?ht+0.34*H:null;
  baseY=chin!=null?Math.min(H-200,Math.max(Math.round(H*0.84),Math.round(chin+fs*1.15))):Math.round(H*0.84);
 }
 // Stack the lead tier above the display ink, measured, never on it.
 let displayTop=baseY-fs*.80;
 try{g.save();g.font=font;const m=g.measureText(stretched);if(isFinite(m.actualBoundingBoxAscent)&&m.actualBoundingBoxAscent>0)displayTop=baseY-m.actualBoundingBoxAscent;g.restore()}catch(e){}
 const leadSizes=lead.map(ld=>Math.round(cl(ld.s*.66,36,54)));
 const gap=Math.round(Math.max(30,fs*.22));
 const stackTop=Math.round(displayTop-gap)-(leadSizes.slice(1).reduce((a,x)=>a+Math.round(x*1.35),0));
 if(stackTop<120){const shift=120-stackTop;baseY+=shift;displayTop+=shift}
 let leadY=Math.round(displayTop-gap);
 for(let li=0;li<lead.length;li++){
  const ld=lead[li],ltxt=ld.ws.map(w=>w.t).join(' ');
  const lfs=leadSizes[li];
  g.save();g.textAlign='center';g.textBaseline='alphabetic';g.font=`600 ${lfs}px Cairo, Naskh`;g.direction='rtl';
  g.globalAlpha=alpha*cl(age/.22);g.fillStyle=sc.bg==='cream'?'rgba(30,22,14,.9)':'rgba(255,255,255,.95)';
  if(blur>.4)g.filter=`blur(${Math.max(0,blur-3)}px)`;
  g.fillText(ltxt,cx,leadY);g.restore();
  leadY-=Math.round(lfs*1.35);
 }
 g.save();g.textAlign='center';g.textBaseline='alphabetic';g.direction='rtl';g.font=font;
 if(blur>.4)g.filter=`blur(${blur}px)`;
 g.globalAlpha=alpha*ease;
 const grad=g.createLinearGradient(0,baseY-fs,0,baseY+fs*.14);
 const ramp=sc.bg==='cream'?GOLD_DEEP:GOLD;for(const [c,o] of ramp)grad.addColorStop(o,c);
 g.shadowColor=sc.bg==='cream'?'rgba(90,54,10,.35)':'rgba(246,196,116,.55)';g.shadowBlur=sc.bg==='cream'?16:32;
 g.fillStyle=grad;
 g.translate(cx,baseY);g.scale(1.05-0.05*ease,1.05-0.05*ease);g.fillText(stretched,0,0);
 g.restore();
}
function drawAdaptive(g,sc,t){
 const a=activeGroup(sc._l.groups,t);if(!a)return;
 const {group,alpha}=a,theme=themeFor(sc),normal=captionStyle(theme,sc.bg,'normal',null,null,true),accent=captionStyle(theme,sc.bg,'accent',null,null,true);
 if(sc.captionTreatment==='display'){g.save();drawDisplayCaption(g,sc,t,alpha);g.restore();return}
 // Clip the complete kinetic-typography layer to the measured safe band.
 // No LocalScrim/backplate: contrast comes from deliberate ink/palette choices.
 g.save();
 if(sc._l.card){const z=sc._l.zone;g.beginPath();g.rect(z.x,z.y,z.w,z.h);g.clip();}
 g.textAlign='center';g.textBaseline='alphabetic';
 for(const l of group.lines){
  const k=l.scale,sg=l.rtl?-1:1;let x=l.x-sg*l.tot*k/2;
  // One ink for the whole line: measured over the line's own envelope, so a
  // single line can never mix cream and near-black words.
  const order_=order(l.ws,l.rtl),pos=[];
  {let cx=x;for(const i of order_){pos[i]=cx+sg*l.ws[i].w*k/2;cx+=sg*(l.ws[i].w+l.ws[i].gap)*k}
   let left=Infinity,right=-Infinity,up=0,dn=0;
   for(const i of order_){const w=l.ws[i];left=Math.min(left,pos[i]-w.w*k/2);right=Math.max(right,pos[i]+w.w*k/2);up=Math.max(up,w.up*k);dn=Math.max(dn,w.dn*k)}
   const lineCand=[normal.text,accent.text,theme.light,theme.cream,theme.ink,'#FFFFFF','#000000'];
   const portraitAccent=sc.visualStyle===PORTRAIT_STYLE&&con(theme.accent,theme.cream)>=4.5?theme.accent:null;
   l.ink=portraitAccent||pixelInk(g,left,l.y-up,Math.max(1,right-left),Math.max(1,up+dn),lineCand);
  }
  for(const i of order_){
   const w=l.ws[i],mid=pos[i];x+=sg*(w.w+l.gap)*k;
   if(t<w.at)continue;
   const age=t-w.at,p=cl(age/w.reveal),ease=1-(1-p)**3,pulse=1+w.pulse*Math.sin(Math.PI*cl(age/.42));
   g.save();g.globalAlpha=alpha*ease;g.direction=AR.test(w.t)?'rtl':'ltr';g.font=w.weight+' '+(w.px*k)+'px '+w.font+', Cairo';
   g.fillStyle=l.ink;
   g.translate(mid,l.y+(1-ease)*5);g.scale(pulse,pulse);g.fillText(w.t,0,0);g.restore();
  }
 }g.restore();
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
// V4: opt-in by a compiled autonomous project, or explicitly per scene.
// V3/manual projects keep the original 75 implementations and framing.
const worldMode=sc=>!!WORLD_PROPS[sc.prop]&&(!sc.footage||LAYOUTS.includes(sc.composite))&&(sc.bg==='dark'||COLOR_V7)&&J.quality3d!=='classic'&&
  (sc.visual==='world'||(sc.visual!=='prop'&&J.visualStyle==='cinematic_world'));
function renderSize(w,h){if(R.domElement.width!==w||R.domElement.height!==h)R.setSize(w,h,false);}
function worldComposite(g,st,lay,source){
  g.save();g.imageSmoothingQuality='high';g.drawImage(source,0,0,W,H);
  // Soft, local contrast protection independent of geometry. Keep the rest
  // of the portrait camera's world visible; never shrink it to a prop band.
  const t=lay.t1,b=lay.b1,shade='rgba(5,10,9,';
  if(!COLOR_V7&&t>TOP0+40){const e=Math.min(H,t+100),r=g.createLinearGradient(0,0,0,e);
    r.addColorStop(0,shade+'.88)');r.addColorStop(Math.max(.05,Math.min(.90,(t-15)/e)),shade+'.66)');r.addColorStop(1,shade+'0)');g.fillStyle=r;g.fillRect(0,0,W,e);}
  if(!COLOR_V7&&b<BOT0-20){const a=Math.max(0,b-140),r=g.createLinearGradient(0,a,0,H);
    r.addColorStop(0,shade+'0)');r.addColorStop(Math.min(.75,Math.max(.05,(b-a+75)/(H-a))),shade+'.72)');r.addColorStop(1,shade+'.94)');g.fillStyle=r;g.fillRect(0,a,W,H-a);}
  const v=g.createRadialGradient(540,940,650,540,940,1200);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.38)');g.fillStyle=v;g.fillRect(0,0,W,H);g.restore();
}

const ST=new Map(),MAX_ACTIVE_PROPS=customLoaded?4:MEMORY.props;let propCanvas,propCtx;
// Sample the real geometry envelope once, across the authored shot. Stable
// framing (not frame-by-frame zoom) preserves composition and keeps text safe.
function boundsAt(st){
  st.s.updateMatrixWorld(true);st.c.updateMatrixWorld(true);
  let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
  const v=new THREE.Vector3();
  st.s.traverseVisible(m=>{
    if(!m.isMesh||!m.geometry||m.scale.lengthSq()<1e-5)return;
    const materials=[].concat(m.material||[]);
    if(materials.length&&materials.every(a=>a.transparent&&a.opacity<.12))return;
    if(m.isInstancedMesh){if(!m.boundingBox)m.computeBoundingBox();}
    else if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
    const b=m.isInstancedMesh?m.boundingBox:m.geometry.boundingBox;
    if(!b||b.isEmpty())return;
    for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
      v.set(x,y,z).applyMatrix4(m.matrixWorld).project(st.c);
      if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||v.z<-1||v.z>1)continue;
      left=Math.min(left,v.x);right=Math.max(right,v.x);bottom=Math.min(bottom,v.y);top=Math.max(top,v.y);
    }
  });
  return Number.isFinite(left)?{left:cl(left,-1,1),right:cl(right,-1,1),top:cl(top,-1,1),bottom:cl(bottom,-1,1)}:null;
}
function cuesFor(sc,t){return sc.cover?(Array.isArray(sc.q)?sc.q:[sc._q??1.6]):(sc.cues||[]).map(c=>t-out(c));}
function propOptions(sc){return {...(sc.opts||{}),_duration:Number.isFinite(sc._e)?Math.max(.25,sc._e-sc._t):undefined};}
function frameEnvelope(d,st,sc,o){
  if(d.world||!d.cinematic||o.fit===false||J.autoFrame===false||J.quality3d==='classic')return null;
  const dur=o._duration||4;let r=null;
  for(const u of sc.cover?[J.cover.u??2.5]:[.15,.30*dur,.56*dur,.80*dur,.96*dur]){
    d.draw(st,u,cuesFor(sc,sc._t+u),o);const b=boundsAt(st);if(!b)continue;
    if(!r)r={...b};else{r.left=Math.min(r.left,b.left);r.right=Math.max(r.right,b.right);r.top=Math.max(r.top,b.top);r.bottom=Math.min(r.bottom,b.bottom);}
  }
  if(!r||r.right-r.left<.18||r.top-r.bottom<.18)return null;
  return r;
}
function disposeProp(st){
  const geos=new Set(),mats=new Set(),textures=new Set();
  st.s.traverse(m=>{if(m.geometry)geos.add(m.geometry);for(const a of[].concat(m.material||[]))if(a){mats.add(a);for(const t of Object.values(a))if(t?.isTexture&&!t.userData?.reelShared&&t!==st.s.environment)textures.add(t);}if(m.isInstancedMesh)m.dispose();if(m.isLight&&m.shadow?.map)m.shadow.dispose();});
  geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());R.renderLists.dispose();
}
function getProp(d,sc,i,o){
  if(ST.has(i)){const st=ST.get(i);ST.delete(i);ST.set(i,st);return st;}
  const st=d.build(o);prepareScene(st);st.envelope=frameEnvelope(d,st,sc,o);ST.set(i,st);
  while(ST.size>MAX_ACTIVE_PROPS){const key=ST.keys().next().value;disposeProp(ST.get(key));ST.delete(key);}
  return st;
}
// Explicit transitions clamp a neighbouring scene to the same exact time for
// several frames. Reuse ONLY that exact 3D raster, never approximate motion.
const boundaryRasters=new Map();
function prop(g,sc,i,t,u,lay){
  const d=worldMode(sc)?WORLD_PROPS[sc.prop]:PROPS[sc.prop];if(!d){console.error('unknown prop '+sc.prop);return;}
  const o=propOptions(sc),q=cuesFor(sc,t),st=getProp(d,sc,i,o);
  const [w,h]=rasterSize(d.world?W:GW,d.world?H:GH,PROFILE);
  const boundary=!customLoaded&&!sc.cover&&
    ((sc._transition?.pre>0&&t===sc._t)||(SC[i+1]?._transition?.post>0&&t===sc._e-1/F));
  const key=i+':'+t;let source,hit=boundary?boundaryRasters.get(key):null;
  if(hit){source=hit.canvas;st.shake=hit.shake;}
  else{
    st.shake=0;d.draw(st,Math.max(0,u),q,o);
    renderSize(w,h);st.c.aspect=w/h;st.c.updateProjectionMatrix();
    const restore=directCamera(st,sc,t,out,THREE);try{R.render(st.s,st.c);}finally{restore();}
    source=R.domElement;
    if(boundary){const c=mk(w,h);c.getContext('2d').drawImage(source,0,0);
      boundaryRasters.set(key,{canvas:c,shake:st.shake});
      while(boundaryRasters.size>2){const old=boundaryRasters.keys().next().value;releaseCanvas(boundaryRasters.get(old).canvas);boundaryRasters.delete(old);}
    }
  }
  if(d.world){worldComposite(g,st,lay,source);return;}
  const y0=lay.t1-6,y1=lay.b1+6,mid=(y0+y1)/2;
  let k=Math.min(1.02,(y1-y0)/980),x=540-GW*k/2,y=mid-GH*k/2;
  if(st.envelope){
    const r=st.envelope,w=(r.right-r.left)*GW*.5,h=(r.top-r.bottom)*GH*.5;
    k=Math.min(1.56,(W-86)/w,Math.max(30,y1-y0-70)/h);
    k*=cl(Number(o.scale)||1,.2,2);
    const cx=(r.left+r.right+2)*GW/4,cy=(2-r.top-r.bottom)*GH/4;
    x=540-cx*k;y=mid-cy*k;
  }else{k*=cl(Number(o.scale)||1,.2,2);x=540-GW*k/2;y=mid-GH*k/2;}
  x+=Number(o.offsetX)||0;y+=Number(o.offsetY)||0;
  if(sc.bg==='dark'){const a=d.halo?d.halo(u,q,o):0;halo(g,mid,600*Math.min(1.3,k),a);if(sc.beam)beam(g,t,y1,.33+a);}
  // Fade only at the text keep-out band; the whole prop stays visible at its
  // authored size. Legacy masked designs retain their previous side fade.
  if(!propCanvas){propCanvas=layer(GW,GH);propCtx=propCanvas.getContext('2d');}
  const z=propCtx,fy=v=>cl((v-y)/(k*GH)),fd=30/k/GH;z.globalCompositeOperation='copy';z.drawImage(source,0,0,GW,GH);z.globalCompositeOperation='destination-in';
  const a0=fy(y0),a1=fy(y1),top=cl(a0+fd,a0,a1),bot=cl(a1-(d.mask===1?.14:fd),top,a1);
  let r=z.createLinearGradient(0,0,0,GH);
  r.addColorStop(0,'rgba(0,0,0,'+(a0>0?0:1)+')');r.addColorStop(a0,'rgba(0,0,0,'+(a0>0?0:1)+')');r.addColorStop(top,'#000');r.addColorStop(bot,'#000');r.addColorStop(a1,'rgba(0,0,0,'+(a1<1?0:1)+')');r.addColorStop(1,'rgba(0,0,0,'+(a1<1?0:1)+')');z.fillStyle=r;z.fillRect(0,0,GW,GH);
  if(d.mask===1){r=z.createLinearGradient(0,0,GW,0);r.addColorStop(0,'rgba(0,0,0,0)');r.addColorStop(.12,'#000');r.addColorStop(.88,'#000');r.addColorStop(1,'rgba(0,0,0,0)');z.fillStyle=r;z.fillRect(0,0,GW,GH);}
  if(d.mask===2){r=z.createRadialGradient(540,640,180,540,640,560);r.addColorStop(0,'#000');r.addColorStop(.5,'#000');r.addColorStop(1,'rgba(0,0,0,0)');z.fillStyle=r;z.fillRect(0,0,GW,GH);}
  g.save();g.imageSmoothingQuality='high';if(sc.bg!=='dark')g.filter='drop-shadow(0 24px 24px rgba(20,12,0,.25))';
  const sx=Math.sin(t*90)*st.shake,sy=Math.cos(t*77)*st.shake;g.drawImage(propCanvas,x+sx,y+sy,GW*k,GH*k);g.restore();
}
/* ---- scenes ---- */
const SC=J.scenes.map((s,i)=>({bg:'cream',tr:J.calm?'f':['u','l','u','z'][i%4],...s}));SC.forEach((s,i)=>s._t=i?out(s.at):0);if(J.outro){const o=J.outro,s0=(A.speech+Math.round((A.tail||0)*F))/F;SC.push({bg:o.bg||'dark',tr:J.calm?'f':'z',outro:o,at:0,_t:s0,lines:[]})}
SC.forEach((s,i)=>{
 s._index=i;s._e=SC[i+1]?SC[i+1]._t:TOTAL/F;
 if(adaptive(s)&&hasCard(s))s._card=cardGeometry(s,CB,TOP0,BOT0);
 s._l=layout(s);
});
SC.forEach((s,i)=>{
 const prev=SC[i-1];
 if(prev&&(s._card||prev._card)){
  // A moving transition can move the framed card INTO the fixed caption band;
  // a stationary dissolve is fine only when neither card overlaps either
  // active caption band. Preserve all transitions between non-card scenes.
  const type=typeof s.transition==='string'?s.transition:s.transition?.type;
  if(cardTransitionNeedsCut(type,prev._card?.bounds,prev._l.zone,s._card?.bounds,s._l.zone)){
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
 if(s.prop){const old={...PAL};Object.assign(PAL,theme);try{prop(g,s,s.cover?'cover':i,t,u,s._l);}finally{Object.assign(PAL,old);}}
 if(s.overlay)decorativeOverlay(g,s.overlay,t,W,H,theme.light);
 if(combo&&f){
   const head=HD?.[Math.max(0,Math.min(HD.length-1,Math.round(n)))];
   speakerComposite(g,f,s.composite,W,H,{head,light:theme.light,motion:speakerMotion(s.speakerShot,u,s._e-s._t),crop:CB,cardRect:s._card?.rect});
 }
 if(!COLOR_V7&&(combo||s.broll))textContrast(g,W,H);
 drawEditorialMotion(g,s,t,u,P);
 g.restore();if(!visualOnly)overlay(g,s,t);
}
function overlay(g,s,t){if(s.outro)return;g.save();
 if(!s._l.adaptive&&COLOR_V7&&dynamicBg(s))captionScrim(g,s._l.L,captionStyle(themeFor(s),s.bg,'normal',null,null,true),H,W);
 const right=J.logoCorner=='right',ly=SAFE?84:62;if(LG&&J.cornerLogo!==false){const l=s.bg=='cream'?LG.l:s.bg=='color'?LG.c:LG.d,h0=J.logoH||124,k=Math.min(h0/l.height,300/l.width),w=k*l.width,h=k*l.height;g.imageSmoothingQuality='high';g.drawImage(l,right?W-58-w:58,ly+(h0-h)/2,w,h)}
 if(J.source){g.direction='ltr';g.font='600 26px Cairo';g.fillStyle=s.bg=='cream'||(s.bg=='color'&&P.colorText==P.ink)?'rgba(11,10,8,.7)':'rgba(255,255,255,.78)';if(SAFE){g.textAlign=right?'right':'left';if(s.bg=='dark'){g.shadowColor='rgba(0,0,0,.8)';g.shadowBlur=8}g.fillText(J.source,right?W-62:62,LG?ly+(J.logoH||124)+40:ly+40);g.shadowBlur=0}else{g.textAlign='center';g.fillText(J.source,540,1880)}}if(s._l.adaptive)drawAdaptive(g,s,t);else drawText(g,s._l.L,t);g.restore()}
let a1,b1,ag,bgx,mx,mg;
const PRE=.16,POST=.26;
function transitionBuffers(legacy){
  if(!a1){a1=layer(W,H,{willReadFrequently:true});b1=layer(W,H,{willReadFrequently:true});ag=a1.getContext('2d');bgx=b1.getContext('2d');}
  if(legacy&&!mx){mx=layer(W,H,{willReadFrequently:true});mg=mx.getContext('2d');}
}
/* cover image: a still with its own words, "cover": {"at": 12.3, "bg":"dark", "footage":"full", "lines":[...]} */
window.cover=async()=>{const c={bg:'dark',tr:'u',lines:[],...J.cover,cover:1,punch:false,_q:J.cover.q??1.6};c._t=0;c._l=layout(c);if(ST.has('cover')){disposeProp(ST.get('cover'));ST.delete('cover');}for(const l of c._l.L){l.off=null;for(const w of l.ws)w.at=-9}const t=J.cover.u??2.5,keep=SC.length;SC.push(c);const d=DIR[c.footage],n=(c.at||0)*F;if(d)await load(d,n);if(c.broll)await loadBroll(c,t);c._n=n;X.save();scene(X,keep,t);X.restore();SC.pop();return{u:cv.toDataURL('image/jpeg',.95),warn:c._l.warn}};
window.TRANSITIONS=TRANSITIONS;window.SHOTS=SHOTS;window.MOTIONS=MOTIONS;window.TOTAL=TOTAL;window.PROPS=Object.keys(PROPS);window.WORLD_PROPS=Object.keys(WORLD_PROPS);window.WORLD_PROFILES=WORLD_PROFILES;window.STORY_SCENES=STORY_SCENES;window.STORY_CUES=STORY_CUES;
window.typographyPlan=async()=>{
 const c=document.createElement('canvas');c.width=54;c.height=96;const ctx=c.getContext('2d',{willReadFrequently:true}),result=[];
 for(let i=0;i<J.scenes.length;i++){
  const s=SC[i];if(!adaptive(s)){result.push(null);continue;}
  const v=zoneScene(s),frames=[],groups=s._l.groups,faces=fullFaces(s);
  if(hasCard(s)){const r=selectZone(v,[],groups,TOP0,BOT0,faces);result.push({...r,samples:0,faceBoxes:0});continue;}
  if(s.captionZoneLock&&validZone(s.captionZone,TOP0,BOT0)&&!faces.some(f=>s.captionZone.x<f.x+f.w&&s.captionZone.x+s.captionZone.w>f.x&&s.captionZone.y<f.y+f.h&&s.captionZone.y+s.captionZone.h>f.y)){result.push({zone:s.captionZone,locked:true,samples:0});continue;}
  if((s.prop&&worldMode(s))||s.broll||s.footage==='full'||s.footage==='cutout'){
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
window.INFO=SC.map((s,i)=>({i:i+1,grade:s.grade||WORLD_PROFILES[s.prop]?.grade||'',start:+s._t.toFixed(2),end:+s._e.toFixed(2),exactStart:s._t,exactEnd:s._e,footage:s.footage||(s.outro?'endcard':''),prop:s.prop||'',transition:s._transition?.type||(i?s.tr:(s.transition?.type||s.transition||"hard_cut")),transitionDuration:s._transition?+(s._transition.pre+s._transition.post).toFixed(3):i?.42:0,transitionBefore:s._transition?.pre??(i?.16:0),transitionAfter:s._transition?.post??(i?.26:0),camera:s.camera||'',broll:s.broll||'',composite:s.composite||'',overlay:s.overlay||'',speakerShot:s.speakerShot||'',visualStyle:s.visualStyle||'cinematic_3d',captionZone:s._l.zone||null,cardBounds:s._card?.bounds||null,captionSide:s._l.cardSide||null,captionBlocks:s._l.adaptive?s._l.groups.map(g=>g.box):null,cardTransitionCut:!!s._cardTransitionCut,warn:[
  ...s._l.warn,...(s._transition&&!s._transition.valid?['unknown transition']:[]),...(s._transition&&!Number.isFinite(s._transition.requested)?['invalid transition duration']:[]),...(s.camera&&!SHOTS.includes(s.camera)?['unknown camera']:[]),...((s.cameraMoves||[]).some(m=>!SHOTS.includes(m.to)||!Number.isFinite(m.at)||out(m.at)<s._t||out(m.at)>=s._e)?['unknown camera or invalid camera move']:[]),...(s.lighting&&!LIGHTS.includes(s.lighting)?['unknown lighting']:[]),...(s._l.L.some(l=>!MOTIONS.includes(l.motion))?['unknown text motion']:[]),...(s._e<=s._t?['scene times are not increasing']:[]),...(s._e-s._t<.9?['scene shorter than 0.9s']:[]),
  ...(s.prop&&!PROPS[s.prop]?['unknown prop: '+s.prop]:[]),
  ...(s.prop&&s.footage&&!LAYOUTS.includes(s.composite)?['scene has both footage and prop without composite']:[]),
  ...(s.broll&&(!BA[s.broll]||!(/^[a-z][a-z0-9_-]{0,47}$/).test(s.broll))?['unknown B-roll asset']:[]),
  ...(s.prop&&s.broll?['invalid composite: two backgrounds']:[]),
  ...(s.broll&&s.footage&&!LAYOUTS.includes(s.composite)?['invalid composite: B-roll and footage without layout']:[]),
  ...(s.composite&&(!LAYOUTS.includes(s.composite)||!(s.broll||s.prop)||s.footage!==(s.composite==='speaker_cutout'?'cutout':'card'))?['invalid composite layout']:[]),
  ...(s.overlay&&!OVERLAYS.includes(s.overlay)?['unknown overlay']:[]),...(!['cinematic_3d','editorial_motion','infographic_motion','speaker_focus','hybrid',PORTRAIT_STYLE].includes(s.visualStyle||'cinematic_3d')?['unknown visual style']:[]),...(s.visualStyle===PORTRAIT_STYLE&&s.footage!=='cutout'?['editorial_portrait needs the prepared cutout (prep_footage --cutout)']:[]),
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
window.RENDER_MEMORY=()=>({profile:MEMORY,footage:pc.size,broll:BC.size,backgrounds:BG.size,activeProps:ST.size,transitionBuffers:!!a1,propBuffer:!!propCanvas});
window.READY=1;
