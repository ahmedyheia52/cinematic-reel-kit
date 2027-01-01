import test from 'node:test';
import assert from 'node:assert/strict';
import {editorial} from '../engine/editorial-motion.js';
function mock(){const calls=[];return {calls,save(){},restore(){},beginPath(){},arc(...a){calls.push(['arc',...a])},stroke(){calls.push(['stroke'])},fill(){calls.push(['fill'])},moveTo(){},lineTo(){calls.push(['line'])},set globalAlpha(v){},set strokeStyle(v){},set fillStyle(v){},set lineWidth(v){}}}
test('editorial motion draws measured circular editorial graphics',()=>{const g=mock();editorial(g,{visualStyle:'editorial_motion',_e:4,_t:0},1,1);assert.ok(g.calls.some(x=>x[0]==='arc'));assert.ok(g.calls.some(x=>x[0]==='line'));});
test('cinematic scenes remain visually untouched by editorial layer',()=>{const g=mock();editorial(g,{visualStyle:'cinematic_3d',_e:4,_t:0},1,1);assert.equal(g.calls.length,0);});
test('infographic, speaker focus and hybrid draw without browser-specific APIs',()=>{for(const visualStyle of ['infographic_motion','speaker_focus','hybrid']){const g=mock();editorial(g,{visualStyle,_e:4,_t:0},1,1);assert.ok(g.calls.length>0)}});
