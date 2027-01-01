// V9 (card geometry correction). All measurements are authored portrait pixels.
// The decoder crop is NOT the card's destination. Both analysis and drawing
// use the very same destination geometry; no pixel segmentation is needed.
const W=1080,H=1920;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const CARD_PLACEMENTS=Object.freeze(['top','middle','bottom']);
export const hasCard=sc=>sc.composite==='speaker_card'||(sc.footage==='card'&&!sc.composite);
export function cardGeometry(sc={},crop=[0,60,1080,1150],top=238,bottom=1590){
 const composite=sc.composite==='speaker_card';
 // A card may be asked for at a smaller width than the default 920 (the
 // reference edit uses a smaller rounded card under the captions).
 const scale=Number.isFinite(sc.cardScale)?clamp(sc.cardScale,.4,1):1;
 const w=composite?W*.63:Math.round(920*scale);
 const ratio=Number(crop?.[3])/Number(crop?.[2]);
 const h=composite?H*.29:Math.min(1000,w*(Number.isFinite(ratio)&&ratio>0?ratio:1150/1080));
 // The colored backing is part of the occupied rectangle, not blank space.
 const lip=composite?0:26;
 const placement=CARD_PLACEMENTS.includes(sc.cardPlacement)?sc.cardPlacement:'bottom';
 const legacyY=composite?H*.57:790+(1000-h)*.6;
 const y=clamp(Number.isFinite(sc.cardY)?sc.cardY:placement==='top'?top:placement==='middle'?(top+bottom-h-lip)/2:legacyY,0,H-h-lip);
 const rect={x:(W-w)/2,y,w,h};
 return {placement,rect,lip,bounds:{x:rect.x-lip,y,w:w+lip,h:h+lip}};
}
// Largest contiguous full-width band, intersected with the existing reel safe
// interval. Exact ties go above. Fractional coordinates are intentionally kept.
export function cardFreeZone(bounds,top=238,bottom=1590){
 const above=clamp(bounds.y,top,bottom)-top;
 const below=bottom-clamp(bounds.y+bounds.h,top,bottom);
 const side=above+1e-7>=below?'above':'below',h=side==='above'?above:below;
 return {side,zone:{x:84,y:side==='above'?top:bottom-h,w:912,h},above,below};
}
// Adaptive card outer frame is static (interior video zoom is independent).
// Legacy caller can supply its original entrance scale/offset/backing animation.
export function drawFramedCard(g,img,geometry,crop,{e=1,o=geometry.lip,z=1,backing='#fff',shadow='rgba(0,0,0,.4)',shadowY=0,stroke='#fff'}={}){
 const {x,y,w,h}=geometry.rect,k=.9+.1*e;
 g.save();g.translate(x+w/2,y+h/2+(1-e)*120);g.scale(k,k);g.translate(-(x+w/2),-(y+h/2));
 g.fillStyle=backing;g.beginPath();g.roundRect(x-o,y+o,w,h,40);g.fill();
 g.save();g.shadowColor=shadow;g.shadowBlur=60;g.shadowOffsetY=shadowY;g.fillStyle='#111';g.beginPath();g.roundRect(x,y,w,h,40);g.fill();g.restore();
 g.save();g.beginPath();g.roundRect(x,y,w,h,40);g.clip();g.imageSmoothingQuality='high';
 const zh=crop[2]*h/w;
 g.drawImage(img,crop[0],crop[1]+(crop[3]-zh)/2,crop[2],zh,x+w/2-w*z/2,y+h/2-h*z/2,w*z,h*z);
 g.restore();g.strokeStyle=stroke;g.lineWidth=5;g.beginPath();g.roundRect(x+2,y+2,w-4,h-4,38);g.stroke();g.restore();
}

// A fixed caption band must not be invaded by a card that slides/zooms or is
// crossfading from the other placement. No restrictions on non-card transitions.
const intersects=(a,b)=>a&&b&&a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
export function cardTransitionNeedsCut(type,fromCard,fromZone,toCard,toZone){
 if(!fromCard&&!toCard)return false;
 if(['hard_cut','match_cut','smash_cut'].includes(type))return false;
 const stationary=['soft_dissolve','dip_black','dip_color'].includes(type);
 return !stationary||!!intersects(fromCard,toZone)||!!intersects(toCard,fromZone);
}
