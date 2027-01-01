import test from 'node:test';
import assert from 'node:assert/strict';
import {editorial} from '../engine/editorial-motion.js';
function mock(){const calls=[];return {calls,save(){},restore(){},beginPath(){},arc(...a){calls.push(['arc',...a])},stroke(){calls.push(['stroke'])},fill(){calls.push(['fill'])},moveTo(){},lineTo(){calls.push(['line'])},set globalAlpha(v){},set strokeStyle(v){},set fillStyle(v){},set lineWidth(v){}}}
test('editorial motion draws measured circular editorial graphics',()=>{const g=mock();editorial(g,{visualStyle:'editorial_motion',_e:4,_t:0},1,1);assert.ok(g.calls.some(x=>x[0]==='arc'));assert.ok(g.calls.some(x=>x[0]==='line'));});
test('cinematic scenes remain visually untouched by editorial layer',()=>{const g=mock();editorial(g,{visualStyle:'cinematic_3d',_e:4,_t:0},1,1);assert.equal(g.calls.length,0);});
test('infographic, speaker focus and hybrid draw without browser-specific APIs',()=>{for(const visualStyle of ['infographic_motion','speaker_focus','hybrid']){const g=mock();editorial(g,{visualStyle,_e:4,_t:0},1,1);assert.ok(g.calls.length>0)}});
test('the three infographic compositions each draw their own graphic',()=>{
  const draw=(variant)=>{const calls=[];const g={calls,save(){},restore(){},beginPath(){},arc(...a){calls.push('arc')},stroke(){calls.push('stroke')},fill(){calls.push('fill')},moveTo(){},lineTo(){calls.push('line')},fillRect(){calls.push('rect')},set globalAlpha(v){},set strokeStyle(v){},set fillStyle(v){},set lineWidth(v){}};editorial(g,{visualStyle:'infographic_motion',infographic:variant,_e:4,_t:0},1,1);return calls};
  const multiply=draw('multiply'),months=draw('months'),compass=draw('compass'),ruler=draw('ruler');
  for(const c of [multiply,months,compass])assert.ok(c.length>0);
  assert.ok(multiply.filter(x=>x==='rect').length>0);      // measured bars
  assert.ok(months.filter(x=>x==='rect').length>multiply.filter(x=>x==='rect').length); // twelve tiles
  assert.equal(compass.filter(x=>x==='rect').length,0);     // direction, no tiles
  assert.notEqual(months.length,ruler.length);
});
test('an unknown composition falls back to the measured ruler composition',()=>{
  const draw=(variant)=>{const calls=[];const g={calls,save(){},restore(){},beginPath(){},arc(){calls.push('arc')},stroke(){calls.push('stroke')},fill(){},moveTo(){},lineTo(){calls.push('line')},fillRect(){calls.push('rect')},set globalAlpha(v){},set strokeStyle(v){},set fillStyle(v){},set lineWidth(v){}};editorial(g,{visualStyle:'infographic_motion',infographic:variant,_e:4,_t:0},1,1);return calls.length};
  assert.equal(draw('nope'),draw(undefined));
});
test('the palette argument is accepted and used without a browser canvas',()=>{
  const calls=[];const g={calls,save(){},restore(){},beginPath(){},arc(){calls.push('arc')},stroke(){calls.push('stroke')},fill(){},moveTo(){},lineTo(){calls.push('line')},fillRect(){calls.push('rect')},set globalAlpha(v){},set strokeStyle(v){},set fillStyle(v){calls.push(v)},set lineWidth(v){}};
  editorial(g,{visualStyle:'infographic_motion',infographic:'multiply',_e:4,_t:0},1,1,{accent:'#123456',cream:'#abcdef',ink:'#0a0b0c'});
  assert.ok(calls.includes('#123456'));
});
