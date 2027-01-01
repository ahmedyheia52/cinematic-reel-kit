// V11 drawn illustration layer: a figure in a place, canvas 2D only.
// A scene supplies what it needs; the same code draws a different place and a
// different action for a different sentence.
const CL=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const EASE=t=>{t=CL(t);return t*t*(3-2*t)};
const INK='#171310',WALL='#2b211a',WALL2='#1d1611',FLOOR='#241a14',FLOOR2='#170f0b';
const THOBE='#efe6cf',THOBE_SH='#d8cdb4',BISHT='#2f5d3a',BISHT_SH='#234a2c',SKIN='#e6c49c',SKIN_SH='#cfa87e';
const WARM='#f4d79a',WARML='#ffecc4',COLD='#b9cbd8';
function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function ell(g,x,y,rx,ry,c,a=1){g.save();g.globalAlpha*=a;g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();g.restore()}
function glow(g,x,y,r,c,a){if(a<=.002)return;g.save();g.globalCompositeOperation='screen';const q=g.createRadialGradient(x,y,r*.05,x,y,r);q.addColorStop(0,c);q.addColorStop(1,'rgba(0,0,0,0)');g.globalAlpha*=a;g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);g.restore()}
function spill(g,cx,y,w,h,color,a){g.save();g.globalCompositeOperation='screen';g.globalAlpha*=a;const q=g.createLinearGradient(0,y,0,y+h);q.addColorStop(0,color);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.beginPath();g.moveTo(cx-w*.16,y);g.lineTo(cx+w*.16,y);g.lineTo(cx+w*.62,y+h);g.lineTo(cx-w*.62,y+h);g.closePath();g.fill();g.restore()}

// One figure: thobe, bisht with wide sleeves, head with no features.
function figure(g,x,y,h,opt={}){
  const face=opt.facing||'front',walk=opt.walk||0,arm=opt.arm||0,sway=opt.sway||0,turn=opt.turn??1;
  const w=h*.215;
  g.save();g.translate(x,y);g.scale(turn,1);
  // feet and legs
  const legX=w*.16,legTop=-h*.40,legW=w*.17;
  g.fillStyle=THOBE_SH;
  for(const s of [-1,1]){
    const lift=walk?Math.max(0,Math.sin((walk+s*.5)*Math.PI*2))*h*.03:0;
    g.beginPath();g.moveTo(s*legX-legW*.5,legTop);g.lineTo(s*legX+legW*.5,legTop);g.lineTo(s*legX+legW*.55,-lift);g.lineTo(s*legX-legW*.55,-lift);g.closePath();g.fill();
    g.fillStyle=INK;g.fillRect(s*legX-legW*.6,-lift-h*.018,legW*1.2,h*.018);g.fillStyle=THOBE_SH;
  }
  // thobe: long panel to the floor
  g.fillStyle=THOBE;g.beginPath();
  g.moveTo(-w*.42,-h*.44);g.lineTo(w*.42,-h*.44);g.lineTo(w*.56,-h*.02);g.lineTo(-w*.56,-h*.02);g.closePath();g.fill();
  g.fillStyle=THOBE_SH;g.beginPath();g.moveTo(-w*.10,-h*.44);g.lineTo(w*.02,-h*.44);g.lineTo(w*.05,-h*.02);g.lineTo(-w*.06,-h*.02);g.closePath();g.fill();
  // bisht: two open front panels over the shoulders, sleeves at the sides
  g.fillStyle=BISHT;
  g.beginPath();g.moveTo(-w*.40,-h*.44);g.quadraticCurveTo(-w*.26,-h*.52,-w*.10,-h*.53);g.lineTo(-w*.10,-h*.05);g.lineTo(-w*.50,-h*.06);g.closePath();g.fill();
  g.beginPath();g.moveTo(w*.40,-h*.44);g.quadraticCurveTo(w*.26,-h*.52,w*.10,-h*.53);g.lineTo(w*.10,-h*.05);g.lineTo(w*.50,-h*.06);g.closePath();g.fill();
  g.fillStyle=BISHT_SH;
  g.beginPath();g.moveTo(-w*.44,-h*.46);g.lineTo(-w*.30,-h*.48);g.lineTo(-w*.38,-h*.06);g.lineTo(-w*.52,-h*.06);g.closePath();g.fill();
  // sleeves, one can gesture
  for(const s of [-1,1]){
    const a=(s>0?arm:0);
    g.save();g.translate(s*w*.38,-h*.42);g.rotate(s*(a*.9+.12));
    g.fillStyle=s>0?BISHT:BISHT_SH;g.beginPath();g.moveTo(-w*.15,0);g.lineTo(w*.15,0);g.lineTo(w*.21,h*.31);g.lineTo(-w*.19,h*.31);g.closePath();g.fill();
    g.fillStyle=SKIN_SH;g.beginPath();g.ellipse(0,h*.335,w*.038,h*.020,0,0,Math.PI*2);g.fill();
    g.restore();
  }
  // head: oval, no features
  g.fillStyle=SKIN_SH;g.fillRect(-w*.07,-h*.53,w*.14,h*.06);
  g.fillStyle=SKIN;g.beginPath();g.ellipse(0,-h*.60,w*.16,h*.082,0,0,Math.PI*2);g.fill();
  if(face!=='front'){g.fillStyle=SKIN_SH;g.beginPath();g.ellipse(0,-h*.60,w*.055,h*.082,0,0,Math.PI*2);g.fill()}
  g.restore();
}

// The place: a dark room, one light source, one telling object.
function place(g,W,H,kind,u,cue,theme){
  const horizon=H*.60;
  const wall=g.createLinearGradient(0,0,0,horizon);wall.addColorStop(0,WALL2);wall.addColorStop(1,WALL);g.fillStyle=wall;g.fillRect(0,0,W,horizon);
  const fl=g.createLinearGradient(0,horizon,0,H);fl.addColorStop(0,FLOOR);fl.addColorStop(1,FLOOR2);g.fillStyle=fl;g.fillRect(0,horizon,W,H-horizon);
  rect(g,0,horizon-2,W,3,'rgba(0,0,0,.35)');
  const rise=EASE(CL((u-cue)/1.1));
  if(kind==='doorway'){
    const dw=W*.34,dh=H*.36,dx=W*.5-dw/2,dy=horizon-dh;
    g.save();g.globalAlpha*=.9;rect(g,dx-10,dy-12,dw+20,dh+12,'#120d0a');g.restore();
    g.save();g.globalAlpha*=rise;rect(g,dx,dy,dw,dh,WARM);g.restore();
    glow(g,W*.5,horizon-dh*.5,dw*1.6,WARML,.35*rise);
    spill(g,W*.5,horizon,dw*1.4,H*.26,WARM,.30*rise);
  }
  if(kind==='bars'||kind==='rain'){
    const ww=W*.34,wh=H*.26,wx=W*.5-ww/2,wy=H*.20;
    g.save();g.globalAlpha*=.85;rect(g,wx-8,wy-8,ww+16,wh+16,'#120d0a');g.restore();
    const c=kind==='bars'?COLD:WARM;
    g.save();g.globalAlpha*=.55*rise;rect(g,wx,wy,ww,wh,c);g.restore();
    g.strokeStyle='rgba(18,13,10,.92)';g.lineWidth=5;
    for(let i=1;i<5;i++){const x=wx+ww*i/5;g.beginPath();g.moveTo(x,wy);g.lineTo(x,wy+wh);g.stroke()}
    for(let i=1;i<3;i++){const y=wy+wh*i/3;g.beginPath();g.moveTo(wx,y);g.lineTo(wx+ww,y);g.stroke()}
    if(kind==='rain'){
      g.strokeStyle='rgba(230,240,245,.55)';g.lineWidth=2;
      for(let i=0;i<26;i++){
        const x=wx+((i*37)%Math.round(ww)),ph=((u*.55+i*.13)%1);
        const y=wy+ph*wh;g.beginPath();g.moveTo(x,y);g.lineTo(x-3,y+16);g.stroke();
      }
    }
    glow(g,W*.5,wy+wh*.5,ww*1.3,c,.22*rise);
    spill(g,W*.5,horizon,ww*1.2,H*.2,c,.18*rise);
  }
  if(kind==='lantern'){
    const lx=W*.5,ly=H*.30;
    g.save();g.globalAlpha*=.9;g.strokeStyle='#120d0a';g.lineWidth=6;g.beginPath();g.moveTo(lx,ly-H*.075);g.lineTo(lx,ly-H*.035);g.stroke();g.restore();
    g.save();g.globalAlpha*=rise;g.fillStyle=WARM;g.beginPath();g.moveTo(lx-38,ly-24);g.lineTo(lx+38,ly-24);g.lineTo(lx+26,ly+46);g.lineTo(lx-26,ly+46);g.closePath();g.fill();g.restore();
    glow(g,lx,ly+8,240,WARML,.55*rise);
    spill(g,lx,horizon,300,H*.24,WARM,.22*rise);
  }
  if(kind==='room'){
    glow(g,W*.5,horizon-H*.10,420,WARM,.18*rise);
    spill(g,W*.5,horizon,W*.6,H*.22,WARM,.16*rise);
  }
  // vignette keeps the eye on the light
  const v=g.createRadialGradient(W*.5,H*.45,H*.18,W*.5,H*.5,H*.75);
  v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.62)');
  g.fillStyle=v;g.fillRect(0,0,W,H);
}

export function drawIllustration(g,sc,u,W,H){
  const I=sc.illustration||{};if(!I.place)return;
  const cue=Math.max(0,I.cue||0),F=I.figure||{};
  g.save();
  place(g,W,H,I.place,u,cue);
  const floorY=H*(F.floorY??0.655);
  const h=H*(F.scale??0.42);
  const state=F.state||'stand';
  const enter=EASE(CL((u-cue*.6)/.9));
  let x=W*(F.x??0.5),walk=0,arm=0,turn=1;
  if(state==='walk'){
    const t=CL((u-cue)/2.4);x=W*((F.x??0.34)+(F.to??0.52)*EASE(t)-0);walk=u*1.1;
  }
  if(state==='turn')turn=Math.cos(CL((u-cue)/1.2)*Math.PI);
  if(state==='gesture')arm=EASE(CL((u-cue)/.8))*.9;
  const sway=state==='stand'?Math.sin(u*1.2)*.006*h:0;
  g.globalAlpha*=CL(enter*1.05);
  figure(g,x,floorY+sway,h,{facing:F.facing||'front',walk,arm,turn});
  // contact shadow
  ell(g,x,floorY+6,h*.20,h*.028,'rgba(0,0,0,.5)',.55*enter);
  g.restore();
}
