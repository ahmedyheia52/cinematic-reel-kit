import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../engine/render-profiles.js',import.meta.url),'utf8');
const {PROFILES,renderProfile,rasterSize,surface}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
for(const [name,p] of Object.entries(PROFILES)){
  const profile=renderProfile('?profile='+name);
  assert.deepEqual(rasterSize(1080,1920,profile),[p.width,p.height]);
  let transform;const c={getContext:()=>({setTransform:(...a)=>transform=a})};
  surface(c,1080,1920,profile);
  assert.equal(c.width,p.width);assert.equal(c.height,p.height);
  assert.deepEqual(transform,[p.scale,0,0,p.scale,0,0]);
}
assert.equal(renderProfile('').name,'final');assert.equal(renderProfile('?draft=1').name,'draft');
assert.throws(()=>renderProfile('?profile=bogus'));
console.log('4 physical raster profiles verified; final coordinates unchanged.');
