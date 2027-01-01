// V11 drawn symbol layer: a symbolic thing in a dark room, canvas 2D only.
// A scene names its symbol, where it sits and when its light comes up; the
// same code draws a different thing for a different sentence.
const CL=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const EASE=t=>{t=CL(t);return t*t*(3-2*t)};
const DARKP={wall:'#2b211a',wall2:'#1d1611',floor:'#241a14',floor2:'#170f0b',dark:'#120d0a',light:'#f4d79a',lightl:'#ffecc4',stone:'#4a4038',stonehi:'#6b5f54',ink:'#171310',vig:.66,gk:1};
const LIGHTP={wall:'#efe6d4',wall2:'#ded2bc',floor:'#e4d8c2',floor2:'#cfc0a6',dark:'#b9a98e',light:'#b8791f',lightl:'#d99a3c',stone:'#6b5f54',stonehi:'#8a7d6f',ink:'#1a1512',vig:.34,gk:.5};
const P0=DARKP; let PAL0=DARKP;
const COLD='#b9cbd8';

export const SYMBOLS=['threshold','door_ajar','window_bars','window_rain','lamp','stone','mark','scale','wall','weight','crack'];

function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function ell(g,x,y,rx,ry,c,a=1){g.save();g.globalAlpha*=a;g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();g.restore()}
function glow(g,x,y,r,c,a){a*=PAL0.gk;if(a<=.002)return;g.save();g.globalCompositeOperation='screen';const q=g.createRadialGradient(x,y,r*.04,x,y,r);q.addColorStop(0,c);q.addColorStop(1,'rgba(0,0,0,0)');g.globalAlpha*=a;g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);g.restore()}
function spill(g,cx,y,w,h,color,a){a*=PAL0.gk;if(a<=.002)return;g.save();g.globalCompositeOperation='screen';g.globalAlpha*=a;const q=g.createLinearGradient(0,y,0,y+h);q.addColorStop(0,color);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.beginPath();g.moveTo(cx-w*.14,y);g.lineTo(cx+w*.14,y);g.lineTo(cx+w*.60,y+h);g.lineTo(cx-w*.60,y+h);g.closePath();g.fill();g.restore()}
function room(g,W,H){
  const horizon=H*.60;
  const wall=g.createLinearGradient(0,0,0,horizon);wall.addColorStop(0,PAL0.wall2);wall.addColorStop(1,PAL0.wall);g.fillStyle=wall;g.fillRect(0,0,W,horizon);
  const fl=g.createLinearGradient(0,horizon,0,H);fl.addColorStop(0,PAL0.floor);fl.addColorStop(1,PAL0.floor2);g.fillStyle=fl;g.fillRect(0,horizon,W,H-horizon);
  rect(g,0,horizon-2,W,3,'rgba(0,0,0,'+(PAL0.vig>.5?'.38':'.22')+')');
  return horizon;
}
function vignette(g,W,H){
  const v=g.createRadialGradient(W*.5,H*.46,H*.16,W*.5,H*.5,H*.78);
  v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,'+PAL0.vig+')');
  g.fillStyle=v;g.fillRect(0,0,W,H);
}

// Each symbol draws itself and its own light. (x, horizon) is its ground point.
const DRAW={
  // a step up into a lit opening: the threshold of a new month
  threshold(g,W,H,x,horizon,rise,u,s){
    const w=W*.34*s,h=H*.20*s,dx=x-w/2,dy=horizon-h;
    g.save();g.globalAlpha*=.9;rect(g,dx-12,dy-10,w+24,h+10,PAL0.dark);g.restore();
    g.save();g.globalAlpha*=rise;rect(g,dx,dy,w,h*.72,PAL0.light);g.restore();
    rect(g,dx-16,horizon-h*.28-6,w+32,h*.28,'#1a130e');
    g.save();g.globalAlpha*=rise;rect(g,dx-8,horizon-h*.30,w+16,6,PAL0.light);g.restore();
    glow(g,x,horizon-h*.18,w*1.1,PAL0.lightl,.40*rise);
    spill(g,x,horizon,w*1.3,H*.26,PAL0.light,.34*rise);
  },
  // a door left ajar: a blade of light through the gap
  door_ajar(g,W,H,x,horizon,rise,u,s){
    const w=W*.30*s,h=H*.44*s,dx=x-w/2,dy=horizon-h;
    rect(g,dx-10,dy-10,w+20,h+10,PAL0.dark);
    rect(g,dx,dy,w,h,'#171009');
    const gap=w*.16;
    g.save();g.globalAlpha*=rise;rect(g,dx+w-gap,dy+6,gap,h-6,PAL0.light);g.restore();
    g.save();g.globalAlpha*=rise*.85;g.fillStyle=PAL0.light;g.beginPath();
    g.moveTo(dx+w-gap,dy+6);g.lineTo(dx+w,dy+6);g.lineTo(dx+w+W*.10,horizon);g.lineTo(dx+w-gap-W*.04,horizon);g.closePath();g.fill();g.restore();
    glow(g,dx+w-gap*.5,dy+h*.4,w*.9,PAL0.lightl,.35*rise);
    spill(g,x+w*.16,horizon,w*.9,H*.22,PAL0.light,.26*rise);
  },
  // a barred window: what is outside, and the bars in front of it
  window_bars(g,W,H,x,horizon,rise,u,s){
    const w=W*.32*s,h=H*.24*s,dx=x-w/2,dy=H*.22;
    rect(g,dx-9,dy-9,w+18,h+18,PAL0.dark);
    g.save();g.globalAlpha*=.5*rise;rect(g,dx,dy,w,h,COLD);g.restore();
    g.strokeStyle=PAL0.ink;g.lineWidth=5;
    for(let i=1;i<5;i++){const gx=dx+w*i/5;g.beginPath();g.moveTo(gx,dy);g.lineTo(gx,dy+h);g.stroke()}
    for(let i=1;i<3;i++){const gy=dy+h*i/3;g.beginPath();g.moveTo(dx,gy);g.lineTo(dx+w,gy);g.stroke()}
    glow(g,x,dy+h*.5,w*1.2,COLD,.20*rise);
    spill(g,x,horizon,w*.9,H*.18,COLD,.14*rise);
  },
  // rain on a window: weather outside, and the room staying still
  window_rain(g,W,H,x,horizon,rise,u,s){
    const w=W*.32*s,h=H*.24*s,dx=x-w/2,dy=H*.22;
    rect(g,dx-9,dy-9,w+18,h+18,PAL0.dark);
    g.save();g.globalAlpha*=.45*rise;rect(g,dx,dy,w,h,PAL0.light);g.restore();
    g.strokeStyle='rgba(226,238,244,.5)';g.lineWidth=2;
    for(let i=0;i<30;i++){
      const gx=dx+((i*41)%Math.round(w)),ph=((u*.5+i*.11)%1),gy=dy+ph*h;
      g.beginPath();g.moveTo(gx,gy);g.lineTo(gx-3,gy+18);g.stroke();
    }
    g.strokeStyle='rgba(18,13,10,.8)';g.lineWidth=4;g.beginPath();g.moveTo(dx+w*.5,dy);g.lineTo(dx+w*.5,dy+h);g.stroke();
    glow(g,x,dy+h*.5,w*1.1,PAL0.lightl,.18*rise);
  },
  // one lamp hanging in the dark: attention, and what it falls on
  lamp(g,W,H,x,horizon,rise,u,s){
    const ly=H*.30*s+H*.12;
    g.save();g.globalAlpha*=.9;g.strokeStyle=PAL0.dark;g.lineWidth=6;g.beginPath();g.moveTo(x,ly-H*.075);g.lineTo(x,ly-H*.035);g.stroke();g.restore();
    g.save();g.globalAlpha*=rise;g.fillStyle=PAL0.light;g.beginPath();
    g.moveTo(x-38*s,ly-24*s);g.lineTo(x+38*s,ly-24*s);g.lineTo(x+26*s,ly+46*s);g.lineTo(x-26*s,ly+46*s);g.closePath();g.fill();g.restore();
    glow(g,x,ly+10,260*s,PAL0.lightl,.55*rise);
    spill(g,x,horizon,W*.5*s,H*.24,PAL0.light,.22*rise);
  },
  // a weight resting on the ground: the thing that cannot be lifted
  stone(g,W,H,x,horizon,rise,u,s){
    const w=W*.20*s,h=H*.13*s;
    g.save();g.globalAlpha*=rise;
    g.fillStyle=PAL0.stone;g.beginPath();
    g.moveTo(x-w*.5,horizon);g.lineTo(x-w*.40,horizon-h*.86);g.lineTo(x-w*.05,horizon-h);g.lineTo(x+w*.34,horizon-h*.80);g.lineTo(x+w*.5,horizon);g.closePath();g.fill();
    g.fillStyle=PAL0.stonehi;g.beginPath();
    g.moveTo(x-w*.05,horizon-h);g.lineTo(x+w*.34,horizon-h*.80);g.lineTo(x+w*.10,horizon-h*.70);g.closePath();g.fill();
    g.restore();
    glow(g,x,horizon-h*.5,w*1.6,PAL0.lightl,.20*rise);
    spill(g,x,horizon,w*.9,H*.20,PAL0.light,.18*rise);
    ell(g,x,horizon+6,w*.62,h*.12,'rgba(0,0,0,.55)',.6*rise);
  },
  // a mark on a surface: the thing that was done, still there
  mark(g,W,H,x,horizon,rise,u,s){
    const top=H*.26,bot=horizon,h=bot-top,w=W*.34*s;
    g.save();g.globalAlpha*=.55;rect(g,x-w/2,top,w,bot-top,'#241a15');g.restore();
    g.save();g.globalAlpha*=rise;
    g.strokeStyle=PAL0.light;g.lineWidth=7;g.lineCap='round';
    const p=EASE(CL(u/1.6));
    g.beginPath();g.moveTo(x-w*.30,top+h*.52);g.lineTo(x-w*.30+w*.60*p,top+h*.44);g.stroke();
    g.strokeStyle='rgba(244,215,154,.45)';g.lineWidth=3;
    g.beginPath();g.moveTo(x-w*.24,top+h*.60);g.lineTo(x-w*.24+w*.44*p,top+h*.54);g.stroke();
    g.restore();
    glow(g,x,top+h*.5,w*1.1,PAL0.lightl,.22*rise);
  },

  // a slab pressing a beam that bows under it: the weight this place carries
  weight(g,W,H,x,horizon,rise,u,s){
    const beamW=W*.46*s,by=horizon-H*.12*s,bow=H*.045*s*EASE(CL((u-.3)/1.3));
    g.save();g.globalAlpha*=.9;g.fillStyle=PAL0.dark;
    g.fillRect(x-beamW/2-14,by-H*.02,14,H*.06);g.fillRect(x+beamW/2,by-H*.02,14,H*.06);g.restore();
    g.save();g.globalAlpha*=rise;g.strokeStyle=PAL0.stone;g.lineWidth=14;g.lineCap='round';
    g.beginPath();g.moveTo(x-beamW/2,by);g.quadraticCurveTo(x,by+bow*2,x+beamW/2,by);g.stroke();g.restore();
    const sy=by+bow*.95,w=W*.19*s,h=H*.14*s;
    g.save();g.globalAlpha*=rise;g.fillStyle=PAL0.stone;g.beginPath();
    g.moveTo(x-w*.5,sy);g.lineTo(x-w*.44,sy-h*.88);g.lineTo(x-w*.02,sy-h);g.lineTo(x+w*.40,sy-h*.78);g.lineTo(x+w*.5,sy);g.closePath();g.fill();
    g.fillStyle=PAL0.stonehi;g.beginPath();g.moveTo(x-w*.02,sy-h);g.lineTo(x+w*.40,sy-h*.78);g.lineTo(x+w*.12,sy-h*.66);g.closePath();g.fill();g.restore();
    glow(g,x,sy-h*.5,w*1.5,PAL0.lightl,.40*rise);
    spill(g,x,horizon,W*.62*s,H*.22,PAL0.light,.18*rise);
    ell(g,x,horizon+4,W*.26*s,H*.016,'rgba(0,0,0,.55)',.5*rise);
  },
  // a polished surface with a crack across it: the wrong done to yourself
  crack(g,W,H,x,horizon,rise,u,s){
    const w=W*.54*s,h=H*.30*s,px=x-w/2,py=horizon-h*.86;
    g.save();g.globalAlpha*=.95;g.fillStyle=PAL0.dark;g.fillRect(px-10,py-10,w+20,h+16);g.restore();
    g.save();g.globalAlpha*=rise;
    const pl=g.createLinearGradient(px,py,px+w,py+h);pl.addColorStop(0,'#f2ece0');pl.addColorStop(.5,'#ded4c2');pl.addColorStop(1,'#c9bda8');
    g.fillStyle=pl;g.fillRect(px,py,w,h);
    // the crack: a jagged line that grows from the edge as the line is spoken
    const p=EASE(CL((u-.35)/1.4));g.strokeStyle='#5a4f42';g.lineWidth=4;g.lineCap='round';
    const pts=[[px+w*.08,py+h*.16],[px+w*.30,py+h*.42],[px+w*.24,py+h*.58],[px+w*.52,py+h*.74],[px+w*.70,py+h*.62],[px+w*.94,py+h*.86]];
    g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length;i++){
      const t=CL(p*(pts.length-1)-(i-1));if(t<=0)break;
      g.lineTo(pts[i-1][0]+(pts[i][0]-pts[i-1][0])*t,pts[i-1][1]+(pts[i][1]-pts[i-1][1])*t);
    }
    g.stroke();
    g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=1.6;g.beginPath();
    g.moveTo(pts[0][0]+2,pts[0][1]+2);for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0]+2,pts[i][1]+2);g.stroke();
    g.restore();
    glow(g,x,py+h*.4,w*1.0,PAL0.lightl,.20*rise);
    spill(g,x,horizon,W*.5*s,H*.16,PAL0.light,.14*rise);
    ell(g,x,horizon+4,W*.34*s,H*.022,'rgba(0,0,0,.45)',.45*rise);
  },
  // a balance: what is weighed, and which side goes down
  scale(g,W,H,x,horizon,rise,u,s){
    const arm=W*.26*s,py=horizon-H*.20*s;
    rect(g,x-8,py,16,horizon-py,PAL0.dark);
    rect(g,x-arm*.7,horizon-10,arm*1.4,12,PAL0.dark);
    const tilt=.16*EASE(CL((u-.4)/1.4));
    const ly=py-arm*Math.sin(tilt),ry=py+arm*Math.sin(tilt);
    g.strokeStyle='#3b2f26';g.lineWidth=9;g.beginPath();g.moveTo(x-arm,ly);g.lineTo(x+arm,ry);g.stroke();
    for(const [px,pyy] of [[x-arm,ly],[x+arm,ry]]){
      g.strokeStyle='#3b2f26';g.lineWidth=3;g.beginPath();g.moveTo(px,pyy);g.lineTo(px,pyy+H*.06*s);g.stroke();
      g.save();g.globalAlpha*=rise;g.strokeStyle=PAL0.light;g.lineWidth=5;g.beginPath();g.arc(px,pyy+H*.06*s,W*.07*s,0,Math.PI);g.stroke();g.restore();
    }
    glow(g,x,py-arm*.4,W*.5,PAL0.lightl,.20*rise);
    spill(g,x,horizon,W*.6,H*.18,PAL0.light,.16*rise);
  },
  // a bare wall and the light on it: the room itself, holding the words
  wall(g,W,H,x,horizon,rise,u,s){
    const w=W*.46*s;
    g.save();g.globalAlpha*=.4*rise;rect(g,x-w/2,H*.24,w,horizon-H*.24,'#2a1f18');g.restore();
    glow(g,x,H*.40,w*1.1,PAL0.lightl,.30*rise);
    spill(g,x,horizon,w*1.1,H*.22,PAL0.light,.20*rise);
  }
};

export function drawIllustration(g,sc,u,W,H){
  const I=sc.illustration||{};
  const kind=I.symbol||I.kind;
  if(!DRAW[kind])return;
  const cue=Math.max(0,I.cue||0),rise=EASE(CL((u-cue)/1.1));
  const s=Number(I.scale)||1;
  PAL0=(I.mood==='light')?LIGHTP:DARKP;
  g.save();
  const horizon=room(g,W,H);
  DRAW[kind](g,W,H,W*(I.x??0.5),horizon,rise,u,s);
  vignette(g,W,H);
  g.restore();
}
