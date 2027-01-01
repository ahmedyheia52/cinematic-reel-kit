import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {STYLE,portraitGeometry,portraitTicks,portraitScale,headExtent,headBand,drawDisc,drawTicks,clipPortrait} from '../engine/editorial-portrait.js';
import {editorial} from '../engine/editorial-motion.js';

const W=1080,H=1920;
const PAL={accent:'#AF162D',cream:'#F7ECEC',ink:'#0F0808',light:'#FD797A',dark:'#100505'};

function mock(){
  const calls=[];
  const g={calls,save(){},restore(){},beginPath(){},clip(){calls.push(['clip'])},fill(){calls.push(['fill'])},stroke(){calls.push(['stroke'])},
    arc(...a){calls.push(['arc',...a])},moveTo(x,y){calls.push(['moveTo',x,y])},lineTo(x,y){calls.push(['lineTo',x,y])},
    rect(...a){calls.push(['rect',...a])},fillRect(...a){calls.push(['fillRect',...a])},
    set globalAlpha(v){calls.push(['alpha',v])},set strokeStyle(v){calls.push(['stroke',v])},set fillStyle(v){calls.push(['fillStyle',v])},
    set lineWidth(v){calls.push(['lineWidth',v])},set lineCap(v){},set imageSmoothingQuality(v){}};
  return g;
}

test('disc is measured from the frame and sits below the caption band',()=>{
  const geo=portraitGeometry({headTop:1080,W,H});
  assert.equal(geo.r,Math.round(W*0.38));
  assert.equal(geo.cx,540);
  assert.ok(Math.abs(geo.cy-(1080+geo.r*0.72))<1e-9);
  assert.ok(geo.top>238+500,'disc top stays below the caption band');
  assert.ok(geo.bottom<=H,'disc stays inside the frame');
});

test('an off-centre head keeps the whole disc inside the frame',()=>{
  const left=portraitGeometry({headTop:1080,cx:40,W,H});
  const right=portraitGeometry({headTop:1080,cx:1040,W,H});
  assert.ok(left.cx>=left.r,'left edge clamped');
  assert.ok(right.cx+right.r<=W,'right edge clamped');
});

test('ticks are evenly spaced on the disc circumference, two fixed lengths',()=>{
  const geo=portraitGeometry({headTop:1080,W,H});
  const t=portraitTicks(geo);
  assert.equal(t.length,72);
  const step=2*Math.PI/72;
  for(let i=1;i<t.length;i++)assert.ok(Math.abs((t[i].angle-t[i-1].angle)-step)<1e-9,'constant angle step');
  for(const x of t){
    const r0=Math.hypot(x.x0-geo.cx,x.y0-geo.cy),r1=Math.hypot(x.x1-geo.cx,x.y1-geo.cy);
    assert.ok(Math.abs(r0-(geo.r+6))<1e-6,'ticks start just outside the disc edge');
    assert.ok(Math.abs(r1-r0-((x.major?38:20)))<1e-6,'only two tick lengths');
  }
  assert.equal(t.filter(x=>x.major).length,12,'major tick every sixth');
});

test('portrait scale fills the disc from the measured head width',()=>{
  assert.ok(Math.abs(portraitScale(200,410,.52)-2*410*.52/200)<1e-9);
  assert.equal(portraitScale(0,410,.52),1,'no measurement never divides by zero');
  assert.ok(portraitScale(1,410,.52)<=4.5,'clamped');
});

test('head width is measured from the real alpha mask, not assumed',()=>{
  const w=100,h=200,data=new Uint8ClampedArray(w*h*4);
  const paint=(x0,x1,y0,y1)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)data[(y*w+x)*4+3]=255};
  paint(30,70,0,200);            // body
  paint(20,80,10,40);            // wider head band
  const [y0,y1]=headBand(0,H);
  assert.ok(y1>y0);
  const r=headExtent(data,w,h,0,H);
  assert.equal(r.width,60);
  assert.equal(headExtent(new Uint8ClampedArray(w*h*4),w,h,0,H).width,0,'empty mask reports nothing');
});

test('the disc and the ticks are painted with the palette, never a literal',()=>{
  const geo=portraitGeometry({headTop:1080,W,H});
  const g=mock();drawDisc(g,geo,PAL);
  const arc=g.calls.find(c=>c[0]==='arc');
  assert.deepEqual(arc.slice(1),[geo.cx,geo.cy,geo.r,0,Math.PI*2]);
  assert.ok(g.calls.some(c=>c[0]==='fill'));
  assert.ok(g.calls.some(c=>c[0]==='fillStyle'&&c[1]===PAL.accent),'disc uses the scene accent');
  const g2=mock();drawTicks(g2,geo,PAL);
  assert.equal(g2.calls.filter(c=>c[0]==='lineTo').length,72);
  assert.ok(g2.calls.filter(c=>c[0]==='strokeStyle').every(c=>c[1]===PAL.accent),'ticks use the scene accent');
  const other=mock();drawDisc(other,geo,{...PAL,accent:'#0D7457'});
  assert.ok(other.calls.some(c=>c[0]==='fillStyle'&&c[1]==='#0D7457'),'colour follows the palette it is given');
});

test('the real portrait is clipped into the disc',()=>{
  const geo=portraitGeometry({headTop:1080,W,H});
  const g=mock();let painted=false;
  clipPortrait(g,geo,()=>{painted=true});
  assert.ok(painted,'the caller paints inside the clip');
  const arc=g.calls.find(c=>c[0]==='arc');
  assert.deepEqual(arc.slice(1),[geo.cx,geo.cy,geo.r,0,Math.PI*2],'a full circle, not an arc');
  assert.ok(g.calls.some(c=>c[0]==='clip'));
});

test('the portrait style draws no empty ornament layer of its own',()=>{
  const g=mock();
  editorial(g,{visualStyle:STYLE,_e:4,_t:0},1,1);
  assert.equal(g.calls.length,0,'no free-floating circle, rectangle, arc, dot or ruler');
});

test('engine contract: the style is selectable, masked and captioned in two tiers',()=>{
  const src=fs.readFileSync(new URL('../engine/engine.js',import.meta.url),'utf8');
  assert.ok(src.includes('PORTRAIT_STYLE'),'style is accepted by the scene validation list');
  assert.ok(src.includes("editorial_portrait needs the prepared cutout"),'a scene without the real cutout is rejected');
  assert.ok(src.includes('cutoutPortrait('),'cutout scenes route to the portrait renderer');
  assert.ok(src.includes('clipPortrait('),'the portrait is clipped into the disc');
  assert.ok(src.includes("tier==='kicker'")&&src.includes("tier==='sentence'"),'two caption tiers');
  assert.ok(!/editorial_portrait[^\n]*#C8102E/.test(src),'no fixed accent colour for the new style');
});
