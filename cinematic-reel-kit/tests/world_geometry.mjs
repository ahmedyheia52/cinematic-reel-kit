import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
// The CPU test does not pretend to draw canvas textures.
globalThis.document={createElement:()=>{const g=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),measureText:()=>({width:10})},{get:(t,k)=>t[k]??(()=>{})});return {width:256,height:256,getContext:()=>g};}};
const {THREE,prepareScene,configure3D}=await import('./core3d.js');
configure3D('cinematic','cinematic_world');
const {PROPS,WORLD_PROPS,resolveProp}=await import('./props.js');
const {WORLD_PROFILES,WORLD_ALIASES}=await import('./world-profiles.js');
const {directCamera,SHOTS}=await import('./camera.js');
const dir=process.argv[2];const only=(process.env.REELKIT_TEST_ONLY||'').split(',').filter(Boolean);if(dir)fs.mkdirSync(dir,{recursive:true});
assert.equal(Object.keys(PROPS).length,75);assert.equal(Object.keys(WORLD_PROPS).length,75);assert.deepEqual(Object.keys(PROPS).sort(),Object.keys(WORLD_PROFILES).sort());
for(const [old,id] of Object.entries(WORLD_ALIASES)){assert.equal(resolveProp(old),id);assert(!PROPS[old]);assert(PROPS[id]);}
function snapshot(st){
 st.s.updateMatrixWorld(true);st.c.updateMatrixWorld(true);const hash=crypto.createHash('sha256');let count=0;
 for(const n of st.c.matrixWorld.elements)assert(Number.isFinite(n));hash.update(JSON.stringify(st.c.matrixWorld.elements));
 st.s.traverseVisible(o=>{
   for(const n of o.matrixWorld.elements)assert(Number.isFinite(n));
   hash.update(JSON.stringify(o.matrixWorld.elements));
   if(!o.geometry)return;const p=o.geometry.attributes.position;
   if(p){for(const v of p.array)assert(Number.isFinite(v),'non-finite vertex');hash.update(Buffer.from(p.array.buffer,p.array.byteOffset,p.array.byteLength));}
   if(o.isMesh){count+=o.isInstancedMesh?o.count:1;const m=o.material;if(m?.color)hash.update(JSON.stringify(m.color));}
 });
 return {digest:hash.digest('hex'),count};
}
function exportScene(st,name){
 const geos={},materials={},objects=[],lights=[];
 st.s.updateMatrixWorld(true);st.c.updateMatrixWorld(true);
 st.s.traverseVisible(o=>{
   if(o.isLight){lights.push({type:o.type,color:o.color.toArray(),intensity:o.intensity,position:o.getWorldPosition(new THREE.Vector3()).toArray(),target:o.target?.getWorldPosition(new THREE.Vector3()).toArray()});return;}
   if(!o.isMesh||!o.geometry||Array.isArray(o.material))return;
   const g=o.geometry,m=o.material,p=g.attributes.position;if(!p)return;
   if(!geos[g.uuid])geos[g.uuid]={p:Array.from(p.array),faces:g.index?Array.from(g.index.array):null,colors:g.attributes.color?Array.from(g.attributes.color.array):null,drawCount:Number.isFinite(g.drawRange.count)?g.drawRange.count:null};
   if(!materials[m.uuid])materials[m.uuid]={color:m.color?.toArray()||[1,1,1],roughness:m.roughness??.8,metalness:m.metalness??0,bump:m.bumpScale??0,basic:!!m.isMeshBasicMaterial,vertexColors:!!m.vertexColors,transparent:!!m.transparent,opacity:m.opacity??1};
   const entry={g:g.uuid,m:m.uuid,matrix:o.matrixWorld.toArray(),sky:!!o.userData.worldSky};
   if(o.isInstancedMesh){entry.instances=Array.from(o.instanceMatrix.array);entry.colors=o.instanceColor?Array.from(o.instanceColor.array):null;}
   objects.push(entry);
 });
 fs.writeFileSync(dir+'/'+name+'.json',JSON.stringify({name,geos,materials,objects,lights,camera:{matrix:st.c.matrixWorld.toArray(),fov:st.c.fov},background:st.s.background?.toArray()||[.01,.02,.02]}));
}
for(const [name,d] of Object.entries(WORLD_PROPS)){
 if(only.length&&!only.includes(name))continue;assert(PROPS[name],name);let opts={_duration:5};const st=d.build(opts);if(d.profile){assert(st.environmentRoot?.children.length>=3,name+' missing full set');st.s.traverse(o=>assert(!o.userData.miniatureBase,name+' detached display base remains'));}prepareScene(st);st.c.aspect=9/16;st.c.updateProjectionMatrix();
 function draw(t){d.draw(st,t,[t-1.2],opts);return snapshot(st);}
 const a=draw(.35),b=draw(2.25),c=draw(4.75),again=draw(2.25);
 assert.notEqual(a.digest,c.digest,name+' pose failed to change');assert.equal(b.digest,again.digest,name+' seek changed pose');assert(c.count>=3);
 for(const shot of SHOTS){
   const old=st.c.matrixWorld.clone();const restore=directCamera(st,{camera:shot,lighting:'hope',_t:0,_e:5},2.25,v=>v,THREE);snapshot(st);restore();assert(st.c.matrixWorld.elements.every((x,i)=>Math.abs(x-old.elements[i])<1e-10));
 }
 if(dir){draw(({tree_storm:3.4,ark_storm:1.1,sunrise_hope:2.6,ancient_well:2.0})[name]??4.75);exportScene(st,name);}
 console.log(name,'PASS',c.count,'visible mesh instances');
}
console.log('PASS: '+(only.length||75)+' tested worlds, 75 current stock IDs, 3 sampled poses and seek repeat, 16 camera presets each. No WebGL rendering performed.');
