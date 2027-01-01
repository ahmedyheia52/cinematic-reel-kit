import assert from 'node:assert/strict';
import {grid,zones,selectZone,placeGroups,activeGroup,overlaps,validZone,sameZone,typographyPreset,wordTypography,TYPOGRAPHY_STYLES} from '../engine/editing/typography.js';
import {cardGeometry,cardFreeZone,drawFramedCard,cardTransitionNeedsCut} from '../engine/editing/card-layout.js';
import {speakerComposite} from '../engine/editing/composition.js';
const groups=[{width:760,height:230,lines:[{up:80,dn:35},{up:80,dn:35}],gap:0,start:0,off:2},
 {width:400,height:115,lines:[{up:80,dn:35}],gap:0,start:2,off:3}];
const w=54,h=96,rgba=new Uint8ClampedArray(w*h*4);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=y<38?90:((x+y)%2)*255,i=(y*w+x)*4;rgba.set([v,v,v,255],i);}
const f=grid(rgba,w,h),sc={prop:'world'};
const pick=selectZone(sc,[f,f,f],groups);
assert.equal(pick.zone.y,238,'quiet top must win over detailed center/bottom');
const inverted=new Uint8ClampedArray(rgba.length);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=y>54?70:((x+y)%2)*255;inverted.set([v,v,v,255],(y*w+x)*4);}
const low=grid(inverted,w,h);
assert.equal(selectZone(sc,[low,low],groups).zone.y,1170,'quiet bottom must win');
assert.equal(zones({footage:'card'})[0].y+zones({footage:'card'})[0].h,cardGeometry().bounds.y);
const face={x:0,y:900,w:1080,h:500},fp=selectZone({footage:'full'},[f],groups,238,1590,[face]);
assert(!overlaps(fp.zone,face));
const downgrade=selectZone({footage:'full'},[f],groups,238,1590,[{x:0,y:0,w:1080,h:1920}]);
assert.equal(downgrade.downgrade,'card');
const z={x:496,y:400,w:500,h:500};placeGroups(groups,z);
assert.equal(groups[0].lines[0].x,746);
assert(Math.abs(groups[0].box.y+groups[0].box.h/2-650)<1e-7);
assert(groups[0].box.w<z.w);assert(validZone(z));
assert.equal(activeGroup(groups,1).group,groups[0]);assert.equal(activeGroup(groups,2).group,groups[1]);assert.equal(activeGroup(groups,3.2),null);
console.log('V9 negative space, safe geometry, centering and active-group tests passed');

// Use the actual renderer's roundRect commands to establish occupied bounds;
// expected center is independently computed from those bounds and safe limits.
function record(){
 const ops=[];const g=new Proxy({},{get(_,key){
  if(key==='createLinearGradient'||key==='createRadialGradient')return ()=>({addColorStop(){}});
  return (...args)=>ops.push([key,...args]);
 },set(){return true;}});
 return {g,ops};
}
const copyGroups=()=>structuredClone(groups);
function cardCase(placement,extra={},top=238,bottom=1590,crop=[0,60,1080,1150]){
 const scene={footage:'card',cardPlacement:placement,...extra};
 const geometry=cardGeometry(scene,crop,top,bottom);
 const {g,ops}=record();
 if(scene.composite==='speaker_card')speakerComposite(g,{width:1080,height:1920},scene.composite,1080,1920,{crop,cardRect:geometry.rect});
 else drawFramedCard(g,{width:1080,height:1920},geometry,crop);
 const rects=ops.filter(o=>o[0]==='roundRect');
 const drawnTop=Math.min(...rects.map(o=>o[2])),drawnBottom=Math.max(...rects.map(o=>o[2]+o[4]));
 const above=Math.max(0,Math.min(bottom,drawnTop)-top),below=Math.max(0,bottom-Math.max(top,drawnBottom));
 const predictedSide=above+1e-7>=below?'above':'below';
 const expected=predictedSide==='above'?top+above/2:bottom-below/2;
 const measured=copyGroups();
 // A contradictory pixel map and a stale old zone cannot control card layout.
 const pick=selectZone({...scene,cardBounds:geometry.bounds,captionZone:{x:84,y:238,w:912,h:516}},[f,low],measured,top,bottom);
 assert.equal(pick.method,'card_geometry');
 assert.equal(pick.side,predictedSide);
 assert(Math.abs(pick.zone.y+pick.zone.h/2-expected)<=2);
 assert.equal(pick.zone.x+pick.zone.w/2,540);
 assert(sameZone(zones({...scene,cardBounds:geometry.bounds},top,bottom)[0],pick.zone));
 for(const group of placeGroups(measured,pick.zone,true)){
  assert(Math.abs(group.box.y+group.box.h/2-expected)<=2,'center must match actual free band within 2 px');
  assert(Math.abs(group.box.x+group.box.w/2-540)<=2);
  assert(group.box.y>=top&&group.box.y+group.box.h<=bottom+1e-8);
  assert(!overlaps(group.box,geometry.bounds));
  for(const line of group.lines){
   assert(line.y-line.up*line.scale>=pick.zone.y-1e-8);
   assert(line.y+line.dn*line.scale<=pick.zone.y+pick.zone.h+1e-8);
  }
 }
 return {expected,pick,geometry};
}
const bottomCard=cardCase('bottom'),topCard=cardCase('top');
assert.equal(bottomCard.pick.side,'above');assert.equal(topCard.pick.side,'below');
const cardHeight=Math.min(1000,920*1150/1080);
assert(Math.abs(bottomCard.expected-(238+790+(1000-cardHeight)*.6)/2)<1e-8);
assert(Math.abs(topCard.expected-(238+cardHeight+26+1590)/2)<1e-8);
assert.notEqual(bottomCard.expected,topCard.expected);
assert(cardTransitionNeedsCut('soft_dissolve',bottomCard.geometry.bounds,bottomCard.pick.zone,topCard.geometry.bounds,topCard.pick.zone));
assert(!cardTransitionNeedsCut('soft_dissolve',bottomCard.geometry.bounds,bottomCard.pick.zone,bottomCard.geometry.bounds,bottomCard.pick.zone));
assert(cardTransitionNeedsCut('slide_up',bottomCard.geometry.bounds,bottomCard.pick.zone,bottomCard.geometry.bounds,bottomCard.pick.zone));
assert(!cardTransitionNeedsCut('hard_cut',bottomCard.geometry.bounds,bottomCard.pick.zone,topCard.geometry.bounds,topCard.pick.zone));
assert(!cardTransitionNeedsCut('slide_up',null,null,null,null));
assert.equal(cardCase('middle').pick.side,'above','equal free bands prefer above');
assert.equal(cardCase('top',{composite:'speaker_card'}).pick.side,'below');
assert.equal(cardCase('bottom',{composite:'speaker_card'}).pick.side,'above');
cardCase('bottom',{cardY:850},262,1590,[0,80,1080,720]);
cardCase('top',{cardY:310},238,1590,[0,20,1080,800]);
const narrow=cardCase('middle');assert(narrow.pick.zone.h<190);
assert.equal(cardFreeZone({x:0,y:500,w:1080,h:828},238,1590).side,'above');
const fallbackCard=selectZone({footage:'full',cardPlacement:'top'},[f],groups,238,1590,[{x:0,y:0,w:1080,h:1920}]);
assert.equal(fallbackCard.downgrade,'card');assert.equal(fallbackCard.side,'below');
const styles=Object.keys(TYPOGRAPHY_STYLES);
assert.equal(styles.length,4);
for(const name of styles){
 const p=typographyPreset(name),body=wordTypography(p,false,'الصبر',112),focus=wordTypography(p,true,'الصبر',112);
 assert.equal(body.font,'Cairo');assert(focus.px>body.px);assert.equal(wordTypography(p,true,'Faith',112).font,'Cairo');
 assert.equal(wordTypography(p,true,'صبر',112,true).font,'Brand');
}
assert.equal(wordTypography(typographyPreset('cinematic'),true,'الصبر',112).font,'Ruqaa');
assert.equal(wordTypography(typographyPreset('quiet'),true,'الصبر',112).accent,false);
assert.equal(wordTypography(typographyPreset('quiet'),true,'الصبر',112).font,'Naskh');
assert.equal(wordTypography(typographyPreset('statement'),true,'الصبر',112).font,'Kufi');
assert.equal(wordTypography(typographyPreset('editorial'),true,'الصبر',112).font,'Kufi');
assert.notDeepEqual(typographyPreset(undefined,0),typographyPreset(undefined,1));
console.log('V9 card tests: actual draw coordinates, top/bottom/tie/composite/crop/face fallback, <=2px block centering, 4 font presets passed');

const engineSource=await (await import('node:fs/promises')).readFile(new URL('../engine/engine.js',import.meta.url),'utf8');
assert(!engineSource.includes('function localScrim('),'V10 adaptive typography must not contain LocalScrim');
assert(!engineSource.includes('localScrim(g,'),'V10 adaptive typography must not call LocalScrim');
console.log('V10 no-LocalScrim renderer contract passed');
