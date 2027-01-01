import test from 'node:test';
import assert from 'node:assert/strict';
import {editorial} from '../engine/editorial-motion.js';
// Records the draw calls an infographic composition makes, with no browser canvas present.
function canvas(){
  const calls=[];
  return {calls,
    save(){},restore(){},beginPath(){},closePath(){},
    arc(...a){calls.push('arc')},stroke(){calls.push('stroke')},fill(){calls.push('fill')},
    moveTo(){},lineTo(){calls.push('line')},
    fillRect(){calls.push('rect')},strokeRect(){calls.push('rect')},
    fillText(){calls.push('text')},measureText(t){return {width:(''+t).length*24}},
    set globalAlpha(v){},set strokeStyle(v){},set fillStyle(v){},set lineWidth(v){}};
}
function draw(style,variant,pal){
  const g=canvas();
  editorial(g,{visualStyle:style,infographic:variant,_e:4,_t:0},1,1,pal);
  return g.calls;
}
test('editorial motion draws measured circular editorial graphics',()=>{
  const calls=draw('editorial_motion');
  assert.ok(calls.includes('arc'));assert.ok(calls.includes('line'));
});
test('cinematic scenes remain visually untouched by editorial layer',()=>{
  assert.equal(draw('cinematic_3d').length,0);
});
test('infographic, speaker focus and hybrid draw without browser-specific APIs',()=>{
  for(const visualStyle of ['infographic_motion','speaker_focus','hybrid'])assert.ok(draw(visualStyle).length>0);
});
test('each infographic composition draws its own graphic',()=>{
  const multiply=draw('infographic_motion','multiply'),months=draw('infographic_motion','months'),
        referent=draw('infographic_motion','referent'),ruler=draw('infographic_motion','ruler');
  for(const c of [multiply,months,referent])assert.ok(c.length>0);
  assert.ok(multiply.filter(x=>x==='arc').length>=12);   // three dots against nine, same deed
  assert.ok(multiply.filter(x=>x==='text').length>=4);   // both pans are named, and the multiplier
  assert.ok(months.filter(x=>x==='rect').length>=2);     // two month tiles: sacred, then great
  assert.equal(referent.filter(x=>x==='rect').length,4); // the four sacred months the pronoun holds
  assert.ok(referent.filter(x=>x==='text').length>=3);   // pronoun, its referent, the attribution
  assert.notEqual(months.length,ruler.length);
});
test('an unknown composition falls back to the measured ruler composition',()=>{
  assert.equal(draw('infographic_motion','nope').length,draw('infographic_motion',undefined).length);
});
test('the palette argument is accepted and used without a browser canvas',()=>{
  const used=[];const g=canvas();
  g.fillStyle=null;
  const recording={...g,set fillStyle(v){used.push(v)}};
  editorial(recording,{visualStyle:'infographic_motion',infographic:'multiply',_e:4,_t:0},1,1,{accent:'#123456',cream:'#abcdef',ink:'#0a0b0c'});
  assert.ok(used.includes('#123456'));
});
