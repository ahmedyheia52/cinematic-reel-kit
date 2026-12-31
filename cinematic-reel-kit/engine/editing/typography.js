// V9 pure layout and low-cost negative-space sampling (logical 1080x1920).
import {hasCard,cardGeometry,cardFreeZone} from './card-layout.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function overlaps(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;}
export function validZone(z,top=238,bottom=1590){
 return z&&['x','y','w','h'].every(k=>Number.isFinite(z[k]))&&z.x>=60&&z.y>=top&&z.w>=360&&z.h>=190&&z.x+z.w<=1020&&z.y+z.h<=bottom;
}
// These presets change font family, weight, spacing, hierarchy and animation,
// not the transcript. Arabic display families are selected only for words with Arabic letters.
export const TYPOGRAPHY_STYLES=Object.freeze({
 cinematic:{body:700,focusFont:'Ruqaa',focus:700,scale:1.30,wordGap:.23,lineGap:28,accent:true,reveal:.105,pulse:.028},
 editorial:{body:600,focusFont:'Cairo',focus:900,scale:1.20,wordGap:.26,lineGap:34,accent:true,reveal:.105,pulse:.012},
 quiet:{body:600,focusFont:'Naskh',focus:700,scale:1.22,wordGap:.24,lineGap:32,accent:false,reveal:.15,pulse:0},
 statement:{body:800,focusFont:'Kufi',focus:700,scale:1.40,wordGap:.20,lineGap:24,accent:true,reveal:.085,pulse:.035}
});
const styleNames=Object.keys(TYPOGRAPHY_STYLES);
export function typographyPreset(name,index=0){
 return TYPOGRAPHY_STYLES[Object.hasOwn(TYPOGRAPHY_STYLES,name)?name:styleNames[Math.abs(index)%styleNames.length]];
}
export function wordTypography(preset,focus,text,size,brand=false){
 const arabic=/[\p{Script=Arabic}]/u.test(text),display=focus&&preset.focusFont!=='Cairo'&&arabic;
 return {px:size*(focus?preset.scale:1),font:focus&&brand?'Brand':display?preset.focusFont:'Cairo',
   weight:focus?(brand?900:display?700:preset.focusFont!=='Cairo'?900:preset.focus):preset.body,
   accent:focus&&preset.accent,reveal:preset.reveal,pulse:focus?preset.pulse:0};
}
export function cardZone(sc,top=238,bottom=1590){
 return cardFreeZone(sc.cardBounds||cardGeometry(sc,sc.cardCrop,top,bottom).bounds,top,bottom);
}
export function sameZone(a,b){
 return !!a&&!!b&&['x','y','w','h'].every(k=>Number.isFinite(a[k])&&Math.abs(a[k]-b[k])<.00001);
}
export function zones(sc,top=238,bottom=1590,faces=[]){
 const band=(y,h)=>({x:84,y:Math.round(y),w:912,h:Math.round(h)});
 const height=bottom-top,wide=420;
 if(hasCard(sc))return [cardZone(sc,top,bottom).zone];
 if(sc.composite){
  const b=sc.composite==='speaker_cutout'?Math.min(720,bottom):Math.min(1000,bottom);
  return [band(top,b-top),band(top,Math.min(420,b-top)),band(Math.max(top,b-420),Math.min(420,b-top))];
 }
 if(sc.footage==='cutout')return [band(top,Math.max(190,Math.min(730,(sc.headTop||880)-150,bottom)-top))];
 if(sc.footage==='full'){
  // Default lower gradient is deliberately preserved. Never select over a
  // detected face, even if its region happens to have low texture.
  const lower=band(Math.max(top,bottom-540),Math.min(540,height));
  const options=[lower,band(Math.max(top,bottom-400),Math.min(400,height)),band(top,Math.min(420,height)),
    {x:84,y:Math.max(top,Math.round((top+bottom)/2)-190),w:500,h:440},
    {x:496,y:Math.max(top,Math.round((top+bottom)/2)-190),w:500,h:440}];
  return (faces.length?options:options.slice(0,2)).filter(z=>!faces.some(f=>overlaps(z,f))&&validZone(z,top,bottom));
 }
 const middle=top+(height-wide)/2;
 if(!sc.prop&&!sc.broll)return [band(middle,wide)];
 if(sc.prop&&sc.visual==='prop')return [band(top,Math.min(420,height))];
 const ys=[top,bottom-wide,middle,top+(height-wide)*.25,top+(height-wide)*.75];
 return [...ys.map(y=>band(y,wide)),
     ...[700,500].flatMap(w=>[0,.5,1].flatMap(x=>[0,.25,.5,.75,1].map(f=>({x:Math.round(84+(912-w)*x),y:Math.round(top+(height-500)*f),w,h:500}))))].filter(z=>validZone(z,top,bottom));
}
export function fitScale(groups,z,card=false){
 const vpad=card?Math.min(72,z.h*.30):72;
 return Math.max(0,Math.min(1,...groups.map(g=>Math.min((z.w-76)/Math.max(1,g.width),(z.h-vpad)/Math.max(1,g.height)))));
}
// Convert a tiny composited frame into luminance/edge evidence, not semantic segmentation.
export function grid(rgba,w,h){
 const l=new Float32Array(w*h),edge=new Float32Array(w*h);
 for(let i=0;i<l.length;i++)l[i]=(.2126*rgba[i*4]+.7152*rgba[i*4+1]+.0722*rgba[i*4+2])/255;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;edge[i]=(Math.abs(l[i]-l[y*w+Math.min(x+1,w-1)])+Math.abs(l[i]-l[Math.min(y+1,h-1)*w+x]))*.5;
 }
 return {w,h,l,edge};
}
function activity(z,frames){
 if(!frames.length)return 0;
 const costs=frames.map((f,k)=>{
  let n=0,sum=0,sq=0,e=0,m=0;
  const x0=Math.floor(z.x/1080*f.w),x1=Math.min(f.w,Math.ceil((z.x+z.w)/1080*f.w));
  const y0=Math.floor(z.y/1920*f.h),y1=Math.min(f.h,Math.ceil((z.y+z.h)/1920*f.h));
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=y*f.w+x,v=f.l[i];n++;sum+=v;sq+=v*v;e+=f.edge[i];if(k)m+=Math.abs(v-frames[k-1].l[i]);}
  n=Math.max(1,n);return 3.4*e/n+.8*Math.sqrt(Math.max(0,sq/n-(sum/n)**2))+.85*m/n;
 });
 return .65*Math.max(...costs)+.35*costs.reduce((a,b)=>a+b,0)/costs.length;
}
export function selectZone(sc,frames,groups,top=238,bottom=1590,faces=[]){
 if(hasCard(sc)){
  const {zone,side,above,below}=cardZone(sc,top,bottom),scale=fitScale(groups,zone,true);
  return {zone,side,above,below,scale,score:null,review:scale<.72,bounds:sc.cardBounds||cardGeometry(sc,sc.cardCrop,top,bottom).bounds,method:'card_geometry'};
 }
 const candidates=zones(sc,top,bottom,faces);
 if(!candidates.length){
  if(sc.footage==='full'){
   const fallback={...sc,footage:'card',cardBounds:sc.fallbackCardBounds};
   return {...selectZone(fallback,[],groups,top,bottom),review:true,downgrade:'card'};
  }
  return {zone:{x:84,y:top,w:912,h:Math.min(754,bottom)-top},score:null,review:true};
 }
 const ranked=candidates.map((zone,i)=>{
  const scale=fitScale(groups,zone),busy=activity(zone,frames);
  const score=busy+Math.max(0,1-scale)*1.4+(scale<.75?.85:0)+(zone.w<700?.12:0)+(sc.footage==='full'&&i>1?.30:0)+i*.0001;
  return {zone,score,scale,busy};
 }).sort((a,b)=>a.score-b.score);
 const r=ranked[0];return {...r,review:r.busy>.34||r.scale<.72};
}
export function placeGroups(groups,z,card=false){
 for(const group of groups){
  const scale=fitScale([group],z,card),h=group.height*scale;
  let y=z.y+(z.h-h)/2;
  for(const l of group.lines){
   l.scale=scale;l.x=z.x+z.w/2;l.y=y+l.up*scale;y+=(l.up+l.dn+group.gap)*scale;
  }
  group.scale=scale;group.box={x:z.x+(z.w-group.width*scale)/2,y:z.y+(z.h-h)/2,w:group.width*scale,h};
 }
 return groups;
}
export function activeGroup(groups,t){
 const g=groups.findLast(g=>t>=g.start);
 if(!g)return null;
 const alpha=g.off==null?1:clamp(1-(t-g.off)/.11,0,1);
 return alpha>0?{group:g,alpha}:null;
}
