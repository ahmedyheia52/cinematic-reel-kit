// CPU contract test: deterministic layer operations and transition time
// math. This uses a recording Canvas API mock, NOT WebGL/pixel rendering.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const base=path.resolve(path.dirname(new URL(import.meta.url).pathname),'../engine/editing');
const importSource=async(name)=>import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(path.join(base,name),'utf8')).toString('base64'));
const {TRANSITIONS,transitionSpec,activeTransition,composite}=await importSource('transitions.js');
const {OVERLAYS,LAYOUTS,SPEAKER_SHOTS,speakerMotion,brollFrame,drawBroll,decorativeOverlay,speakerComposite,textContrast}=await importSource('composition.js');
const {MOTIONS,wordMotion}=await importSource('text-motion.js');
function record(){
  const log=[],g=new Proxy({},{get(t,k){
    if(k==='log')return log;
    if(k==='createRadialGradient'||k==='createLinearGradient')return (...v)=>{log.push([k,...v]);return {addColorStop:(...a)=>log.push(['stop',...a])};};
    return (...a)=>log.push([k,...a.map(v=>v&&typeof v==='object'?'object':v)]);
  },set(t,k,v){log.push(['set',k,typeof v==='object'?'gradient':v]);return true;}});
  return g;
}
const finiteLog=g=>{for(const op of g.log)for(const n of op)if(typeof n==='number')assert(Number.isFinite(n),JSON.stringify(op));};
for(const type of TRANSITIONS){
  let previous={_t:0,_e:3},scene={_t:3,_e:6,transition:{type,before:.67,duration:1.2}};
  const spec=transitionSpec(scene,previous);scene._transition=spec;assert(spec.valid);assert(spec.pre<=1.32&&spec.post<=1.32);
  if(['hard_cut','match_cut','smash_cut'].includes(type))assert.equal(spec.pre+spec.post,0);
  else assert.equal(activeTransition([previous,scene],1,3).to,1);
  for(const p of [0,.15,.5,.87,1]){const g=record(),h=record();composite(g,{id:'a'},{id:'b'},1080,1920,p,spec);composite(h,{id:'a'},{id:'b'},1080,1920,p,spec);finiteLog(g);assert.deepEqual(g.log,h.log);}
}
for(const style of OVERLAYS){const a=record(),b=record(),c=record();decorativeOverlay(a,style,2.5,1080,1920);decorativeOverlay(b,style,2.5,1080,1920);decorativeOverlay(c,style,3.6,1080,1920);assert.deepEqual(a.log,b.log);finiteLog(a);assert(a.log.length>2);if(style!=='rays')assert.notDeepEqual(a.log,c.log);}
for(const layout of LAYOUTS){const g=record();drawBroll(g,{width:1080,height:1920},1080,1920);speakerComposite(g,{width:1080,height:1920},layout,1080,1920,{head:[540,350],crop:[0,60,1080,1150]});textContrast(g,1080,1920);finiteLog(g);assert(g.log.filter(o=>o[0]==='drawImage').length===2);}
for(const s of SPEAKER_SHOTS){for(const t of [-1,0,2,12]){const m=speakerMotion(s,t,4);assert(m.zoom>=1&&m.zoom<=1.0751);assert(Number.isFinite(m.x));}}
const a={fps:24,frames:100};assert.equal(brollFrame(a,-1),0);assert.equal(brollFrame(a,2.5),60);assert.equal(brollFrame(a,100),99);
for(const m of MOTIONS){for(const t of [-1,0,.2,1,4]){const r=wordMotion(m,t,0,true,false);for(const n of Object.values(r))assert(Number.isFinite(n));assert(r.alpha>=0&&r.alpha<=1);}}
assert.equal(TRANSITIONS.length,18);assert.equal(MOTIONS.length,18);
console.log('PASS: 18 transition types, 5 effects, 2 composites, 5 speaker shots, 18 word motions, seek-stable mocked Canvas commands; not pixel rendering.');
