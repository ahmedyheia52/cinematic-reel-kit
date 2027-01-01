import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../engine/editing/color.js',import.meta.url),'utf8');
const {GRADES,paletteFor,captionStyle,captionScrim,mix,contrast,pixelContrastColor}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const brands=[{}, {accent:'#D2AA5A',light:'#F0C26B',dark:'#111111',cream:'#FFF5D2',ink:'#322A1F',color:'#885533'},
 {accent:'#FFFFFF',light:'#000000',dark:'#FFFFFF',cream:'#000000',ink:'#FFFFFF',color:'#AAAAAA'},
 {accent:'#FE0202',light:'#222222',dark:'#170C20',cream:'#EEE9E5',ink:'#10020B',color:'#B03051'}];
let count=0;
for(const grade of Object.keys(GRADES))for(const brand of brands)for(const locked of [false,true])for(const bg of ['dark','cream','color'])for(const role of ['normal','accent','pill']){
  const p=paletteFor(brand,grade,locked),st=captionStyle(p,bg,role,'#777777','#AFAFAF',true);
  assert(st.contrast>=4.5,JSON.stringify({grade,brand,bg,role,st}));
  if(!st.fill)for(const bg of ['#000000','#FFFFFF','#777777','#002040','#CBA990']){
    const actual=mix(st.shade,bg,1-st.alpha);assert(contrast(st.text,actual)>=4.5,JSON.stringify({grade,brand,actual,bg,st}));
  }
  count++;
}

// Pixel-aware ink follows the real local pixels, not scene metadata.
const pixel=(r,g,b)=>({width:2,height:2,data:new Uint8ClampedArray([r,g,b,255,r,g,b,255,r,g,b,255,r,g,b,255])});
assert.equal(pixelContrastColor(pixel(12,12,12),['#FFFFFF','#000000']),'#FFFFFF');
assert.equal(pixelContrastColor(pixel(245,245,245),['#FFFFFF','#000000']),'#000000');
assert.equal(pixelContrastColor(pixel(128,128,128),['#FFFFFF','#000000']),'#000000');

assert.equal(paletteFor(brands[1],'water',true).accent,brands[1].accent);
assert.notEqual(paletteFor(brands[1],'water',false).accent,paletteFor(brands[1],'earth',false).accent);
const ops=[],g={save(){},restore(){},createLinearGradient(...v){assert(v.every(Number.isFinite));return {addColorStop(x){assert(x>=0&&x<=1);}};},fillRect(...v){ops.push(v);}};
captionScrim(g,[{y:320,up:80,dn:20},{y:450,up:60,dn:20},{y:1500,up:70,dn:25}],captionStyle(paletteFor({},'water'),'dark'),1920,1080);
assert.equal(ops.length,2);assert(ops.every(a=>a[1]>=0&&a[1]+a[3]<=1920));
console.log('PASS: '+count+' grade/brand/role combinations at >= 4.5:1 on solid or theoretical scrim composites; 2 measured ink bands. Not pixel rendering.');
