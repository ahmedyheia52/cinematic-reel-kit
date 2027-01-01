// V10.2 editorial portrait. Canvas 2D only, no new runtime dependency.
//
// The style's one graphic idea is a circular portrait of the real speaker: the
// prepared cutout (prep_footage.py --cutout, RGBA mask) is clipped into a filled
// accent disc, and measured ticks sit on that disc's own circumference. Every
// drawn mark therefore wraps something real - the person or the disc that holds
// him. No free-floating circle, rectangle, arc, dot or ruler is drawn here, and
// every colour comes from the scene palette passed in by the engine.
export const STYLE='editorial_portrait';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const TAU=Math.PI*2;

// Default head top in the logical 1080x1920 frame: low enough to leave the
// caption band free above the disc.
export const HEAD_TOP=1020;
// How far the disc reaches above the head, as a fraction of its radius.
export const DISC_ABOVE_HEAD=0.20;

// Disc geometry. The radius is a fraction of the frame width so the portrait
// keeps the same weight at every render profile; the head sits a little under
// the top edge of the disc, the shoulders fill the rest.
export function portraitGeometry({headTop=HEAD_TOP,cx=540,W=1080,H=1920,radius=null}={}){
  const r=Math.round(Number.isFinite(radius)&&radius>0?radius:W*0.42);
  const x=clamp(Number.isFinite(cx)?cx:W/2,r+36,W-r-36);
  const top=headTop-r*DISC_ABOVE_HEAD;
  const y=top+r;
  return {cx:x,cy:y,r,top,bottom:y+r,headTop,W,H};
}

// Evenly spaced radial ticks on the circumference, major every `major` steps.
// Regular, not scattered: the angle step is constant and the lengths come from
// two fixed sizes.
export function portraitTicks({cx,cy,r,count=72,major=6,gap=6,minor=20,majorLen=38}={}){
  const out=[];
  for(let i=0;i<count;i++){
    const a=-Math.PI/2+i*TAU/count,isMajor=i%major===0,inner=r+gap,outer=inner+(isMajor?majorLen:minor);
    out.push({angle:a,major:isMajor,r0:inner,r1:outer,
      x0:cx+Math.cos(a)*inner,y0:cy+Math.sin(a)*inner,
      x1:cx+Math.cos(a)*outer,y1:cy+Math.sin(a)*outer,
      width:isMajor?5:3,alpha:isMajor?.95:.72});
  }
  return out;
}

// Head width in source pixels -> portrait scale. `fill` is how much of the disc
// diameter the head occupies; the cutout is scaled so head and shoulders fill
// the circle instead of leaving a small figure floating inside it.
export function portraitScale(headWidth,r,fill=.50){
  if(!Number.isFinite(headWidth)||headWidth<=0)return 1;
  return clamp(2*r*fill/headWidth,.4,4.5);
}

// Row band (logical 1080x1920 space) used to measure the head: just under the
// head top and down past the eyes.
export function headBand(headTop,H=1920){
  return [headTop+H*.011,headTop+H*.075];
}

// Measure the widest opaque run inside the head band of an RGBA buffer.
// Pure function over pixels so it can be tested without a browser.
export function headExtent(data,w,h,headTop,H=1920,threshold=128){
  const [y0,y1]=headBand(headTop,H),r0=clamp(Math.floor(y0/H*h),0,h-1),r1=clamp(Math.ceil(y1/H*h),r0+1,h);
  let left=Infinity,right=-Infinity;
  for(let y=r0;y<r1;y++)for(let x=0;x<w;x++){
    if(data[(y*w+x)*4+3]<=threshold)continue;
    if(x<left)left=x;
    if(x>right)right=x;
  }
  if(!Number.isFinite(left)||right<left)return {width:0,left:0,right:0};
  return {width:right-left+1,left,right};
}

// Filled accent disc: the backing the portrait is masked into. A disc with the
// real person inside it is never an empty shape.
export function drawDisc(g,geo,p){
  g.save();g.fillStyle=p.accent;g.beginPath();g.arc(geo.cx,geo.cy,geo.r,0,TAU);g.fill();g.restore();
}

// Ticks hug the disc's own edge, so they describe the portrait's circumference.
export function drawTicks(g,geo,p,{count=72,major=6}={}){
  const ticks=portraitTicks({...geo,count,major});
  g.save();g.lineCap='butt';
  for(const t of ticks){
    g.globalAlpha=t.alpha;g.strokeStyle=p.accent;g.lineWidth=t.width;
    g.beginPath();g.moveTo(t.x0,t.y0);g.lineTo(t.x1,t.y1);g.stroke();
  }
  g.restore();
  return ticks;
}

// Where to draw the prepared frame. The source video's own border must never
// fall inside the canvas: the body runs off the screen edge like a normal
// photograph, it never ends on a straight line in the middle of the frame.
// The face is kept inside the disc; the small shift this needs is intended.
export function portraitPlacement(geo,headX,headY,s,W=geo.W){
  let ox=geo.cx-headX*s;
  ox=Math.min(0,Math.max(W-W*s,ox));
  const faceX=ox+headX*s,slack=geo.r*0.55;
  if(Math.abs(faceX-geo.cx)>slack)ox+=geo.cx+(faceX>geo.cx?slack:-slack)-faceX;
  return {ox,oy:geo.headTop-headY*s,cx:geo.cx};
}

// How far the longest tick reaches past the disc's own edge.
export const TICK_REACH=6+38;

// The disc sits where the face wants it, but it is always whole: the disc and
// every tick on it stay inside the canvas. A speaker framed hard to one side
// therefore leans inside the disc instead of pushing it off the frame.
export function portraitCentre(geo,faceX,W=geo.W,margin=.018){
  const pad=geo.r+TICK_REACH+Math.round(W*margin);
  return Math.min(Math.max(faceX,pad),W-pad);
}

// The head is what the disc contains. `neckY` is where the head ends: above it
// the portrait is clipped to the circle, below it the body is drawn free, so
// the shoulders and chest come out of the disc instead of being cut by it.
export function neckLine(geo,headFrameWidth,ratio=1.3){
  return geo.headTop+Math.max(0,headFrameWidth)*ratio;
}

// Clip the real cutout: circle for the head, open frame below the neck.
export function clipPortrait(g,geo,paint,{neckY=null}={}){
  g.save();g.beginPath();g.arc(geo.cx,geo.cy,geo.r,0,TAU);
  if(Number.isFinite(neckY))g.rect(0,neckY,geo.W??1080,Math.max(0,(geo.H??1920)-neckY));
  g.clip();paint();g.restore();
}
