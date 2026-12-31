// V7: extend each remaining subject into a complete local, full-depth set.
// Subject animation and cue timing remain intact. Set geometry is independent
// of subject transforms, with no rotating floor/pedestal or flat photo plane.
import {THREE,V,TAU,cl,rng,smooth,group,put,box,sphere,cyl,organic,WOOD,BARK,LEAF,curveTube,taperedBranch,particles,setParticles,FX,leafGeometry} from './core3d.js';
import {terrain,scatter,sculptedStone,rockCliffs,blockBatch,ocean,waves,crackField} from './world3d.js';
import {WORLD_PROFILES} from './world-profiles.js';

const colors={
 forest:[0x243b38,0x657b61,0x58604b,0xb9d2ba,0xe6cda0],
 earth:[0x403b35,0xa38a6a,0x80694e,0xf1d2ad,0xd1b386],
 dawn:[0x4d5056,0xbc9975,0x948262,0xffdfb2,0xf5c38b],
 amber:[0x292c28,0x786048,0x5a483a,0xeed1a2,0xffcc84],
 slate:[0x29343c,0x7a8587,0x555e60,0xdce5e6,0xa4bfc9],
 water:[0x263c47,0x779da0,0x6d8277,0xb7d8e2,0xf0c99b],
 night:[0x101a2d,0x3b4f67,0x3b4650,0xb8c9e7,0xe9c68e],
 storm:[0x263b48,0x536d77,0x61736c,0xc3d9e1,0xd4b48f]
};
const mat=(c,k='stone')=>organic(c,.94,k);
const C=x=>new THREE.Color(x);
const stone=(g,x,y,z,sx,sy,sz,seed,c)=>{const a=put(g,sculptedStone(seed,2),mat(c),x,y,z);a.scale.set(sx,sy,sz);a.rotation.y=seed*.75;return a;};
function sky(st,g,c){
  // Direction-dependent gradient, opaque sky behind real geometry.
  st.s.background=C(c[0]);st.s.fog=new THREE.FogExp2(c[0],.035);
  const geo=new THREE.SphereGeometry(46,40,24),p=geo.attributes.position,cs=[];
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)/46,x=p.getX(i)/46,z=p.getZ(i)/46,k=cl((y+.05)*2.3);
    const a=C(c[1]).lerp(C(c[0]),smooth(k)).lerp(C(c[4]),.18*Math.pow(Math.max(0,-z*.8+x*.25),5)*Math.exp(-((y-.08)**2)*26));
    cs.push(a.r,a.g,a.b);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(cs,3));
  const m=put(g,geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,toneMapped:false}));
  m.userData.worldSky=true;m.frustumCulled=false;return m;
}
function ridges(g,y,c,seed){
  const a=group(g);
  for(let i=0;i<13;i++)stone(a,(i-6)*2.8,y-1.15,-15-rng(i,seed)*7,3.1+rng(i,seed+1)*2.8,1.7+rng(i,seed+3)*3.5,3.4,i+seed,c[2]);
}
function tiles(g,y,c,wood=false){
  // Real jointed floor runs through the shot to the vanishing point.
  const poses=[];
  for(let r=0;r<20;r++)for(let i=-6;i<=6;i++)poses.push({p:[(i+(r%2)*.5)*1.15,y-.08,5-r*.79]});
  blockBatch(g,1.13,.15,.77,.024,mat(c[2],wood?'wood':'stone'),poses);
}
function archRows(g,y,c,n=6){
  const m=mat(c[2]),poses=[],walls=[];
  for(let j=0;j<n;j++){
    const z=-4.0-j*2.65;
    for(let i=0;i<17;i++){const a=i*Math.PI/16;poses.push({p:[3.05*Math.cos(a),y+2.7+3.05*Math.sin(a),z],r:[0,0,a-Math.PI/2]});}
    for(const s of [-1,1])for(let k=0;k<8;k++)walls.push({p:[s*3.06,y+.20+k*.36,z]});
  }
  blockBatch(g,.61,.55,.65,.07,m,poses);blockBatch(g,.62,.35,.67,.05,m,walls);
  for(const s of [-1,1]){box(g,.40,.17,18,mat(c[1]),s*3.03,y+.13,-5,.035);box(g,.18,.12,18,mat(c[1]),s*3.03,y+2.60,-5,.025);}
}
function chamber(g,y,c,setting,detail){
  tiles(g,y,c,setting==='desk'||setting==='workshop');
  const w=mat(c[2]),trim=mat(c[1]),wood=WOOD();
  // Side walls, depth-visible ceiling beams, masonry with recessed central bay.
  for(const s of [-1,1]){
    box(g,.35,6,14,w,s*4.35,y+2.95,-3.6,.08);
    for(let z=-10;z<4;z+=2.2)box(g,.53,5.6,.55,trim,s*4.03,y+2.75,z,.07);
  }
  box(g,8.5,5.8,.46,w,0,y+2.8,-10.6,.07);
  for(let i=0;i<5;i++)box(g,8.2,.32,.42,wood,0,y+5.6,-1-i*2.2,.04);
  let recess=box(g,3.1,3.7,.10,mat(c[0]),0,y+2.15,-10.32,.06);
  for(const x of [-1.64,1.64])box(g,.15,3.92,.15,trim,x,y+2.15,-10.22,.035);
  box(g,3.4,.17,.23,trim,0,y+4.09,-10.20,.035);
  if(setting==='hall'){archRows(g,y,c);return;}
  if(setting==='desk'||detail==='reading'||detail==='writing'){
    for(const s of [-1,1]){
      box(g,2.15,.13,1.22,wood,s*2.9,y+.32,-2.2,.05);
      for(let i=0;i<6;i++){const a=box(g,.65,.085,.90,mat(i%2?c[1]:c[0],'paper'),s*3.0+.09*Math.sin(i),y+.43+i*.095,-2.35,.018);a.rotation.y=.21*Math.sin(i*2.3);}
    }
  }
  if(setting==='workshop'){
    for(const s of [-1,1]){box(g,1.2,.18,5.8,wood,s*3.25,y+.86,-2.25,.045);
      for(let j=0;j<6;j++){const x=s*(3.0+.23*rng(j,6)),z=-4.4+j*.78;cyl(g,.20,.28,.52+.4*rng(j,8),mat(c[1],'earth'),x,y+1.15,z,18);}}
  }
  if(detail==='fabric'||detail==='mirror'||detail==='window'||detail==='lamp'||detail==='candle'||detail==='parcel'){
    for(const s of [-1,1])for(let j=0;j<10;j++)cyl(g,.08,.08,3.4,mat(c[1],'cloth'),s*(2.95+j*.11),y+2.00,-5.2-.04*Math.sin(j),12);
  }
  if(setting==='studio'){
    for(const s of [-1,1])for(let j=0;j<5;j++)box(g,.048,3.8,.08,new THREE.MeshBasicMaterial({color:c[1],toneMapped:false}),s*(2.7+j*.38),y+2.08,-5.4-j*.13,.009);
  }
}
function plants(g,y,c,detail,seed){
  const holder=group(g);
  const N=detail==='wheat'?470:detail==='autumn'?155:230;
  const stemGeo=new THREE.CylinderGeometry(.014,.025,1,5),headGeo=detail==='wheat'?new THREE.SphereGeometry(.075,8,6):leafGeometry(.27,.067,.19),stemMat=mat(detail==='wheat'?0x8b8050:0x667b50,'leaf'),headMat=mat(detail==='wheat'?0xc9a364:detail==='autumn'?0xac7750:0x95a06c,'leaf');
  headMat.side=THREE.DoubleSide;
  const a=new THREE.InstancedMesh(stemGeo,stemMat,N),b=new THREE.InstancedMesh(headGeo,headMat,N),o=new THREE.Object3D();
  for(let i=0;i<N;i++){
    let x=(rng(i,seed)-.5)*14,z=-1.6-rng(i,seed+2)*18;if(Math.abs(x)<2.05&&z>-3.5)x+=Math.sign(x||1)*2.3;
    const h=detail==='wheat'?.48+rng(i,seed+4)*.83:.16+rng(i,seed+4)*.50;
    o.position.set(x,y+h*.5,z);o.scale.set(1,h,1);o.rotation.set(0,0,.12*(rng(i)-.5));o.updateMatrix();a.setMatrixAt(i,o.matrix);
    o.position.y=y+h;o.rotation.set(.2,rng(i,seed+5)*TAU,.22);o.scale.set(.78,detail==='wheat'?2.65:1,1);o.updateMatrix();b.setMatrixAt(i,o.matrix);b.setColorAt(i,C(0xffffff).multiplyScalar(.64+rng(i,seed)*.36));
  }
  for(const m of [a,b]){m.computeBoundingBox();m.computeBoundingSphere();holder.add(m);}
  return holder;
}
function trees(g,y,c,seed,palm=false){
  const bark=BARK(),leaf=mat(palm?0x77865a:0x657b54,'leaf');
  const ge=sculptedStone(seed,2),foliage=[];
  for(let i=0;i<10;i++){
    const s=i%2?1:-1,x=s*(3.8+rng(i,seed)*5),z=-2.6-Math.floor(i/2)*3.1,h=2.6+2*rng(i,seed+2);
    taperedBranch(g,[[x,y,z],[x+.16,y+h*.42,z],[x-.21,y+h*.79,z],[x+.08,y+h,z]],[.24,.17,.12,.05],bark,{segments:18,sides:8,rough:.13});
    if(palm){
      for(let k=0;k<8;k++){const a=k*TAU/8;curveTube(g,[[x,y+h,z],[x+Math.cos(a)*.7,y+h+.42,z+Math.sin(a)*.7],[x+Math.cos(a)*1.4,y+h-.24,z+Math.sin(a)*1.4]],.055,leaf);}
    }else for(let k=0;k<11;k++){const a=k*2.399;const o=put(g,ge,leaf,x+Math.cos(a)*(.44+rng(k,i)*1.1),y+h-.5+rng(k,i+1)*1.05,z+Math.sin(a)*(.55+rng(k,i+4)*.78));o.scale.set(.64+rng(k,i+2)*.38,.42+rng(k,i+1)*.63,.63);o.rotation.y=a;foliage.push(o);}
  }
}
function houses(g,y,c,detail,seed){
  const old=detail!=='skyline',walls=mat(c[2]),trim=mat(c[1]),dark=mat(c[0]);
  for(let s of [-1,1])for(let i=0;i<8;i++){
    const x=s*(3.35+(i%2)*1.65+rng(i,seed)*1.0),z=-2.9-i*2.05,h=.9+rng(i,seed+6)*(old?2.9:5.3),w=1.35+rng(i,seed+1)*.8;
    box(g,w,h,1.76,walls,x,y+h/2,z,.05);box(g,w+.08,.13,1.84,trim,x,y+h,z,.035);
    if(old){box(g,.33,.78,.035,dark,x,y+.41,z+.89,.018);for(let j=0;j<3;j++)box(g,.20,.20,.22,trim,x+(j-1)*w*.35,y+h+.08,z+.75,.02);}
    else for(let j=0;j<Math.floor(h/.6);j++)for(let k=0;k<3;k++)box(g,.16,.22,.035,trim,x+(k-1)*w*.29,y+.34+j*.58,z+.89,.008);
    if(detail==='grain'||detail==='coins'||detail==='scale'){for(let k=0;k<3;k++)cyl(g,.24,.31,.53,mat(c[1],'cloth'),x-s*.82,y+.27,z+.65+k*.52,18);}
  }
}
function banks(g,y,c,detail){
  // Sloping banks continue on both sides of a water channel. Bridge extends to actual banks.
  for(const s of [-1,1]){
    for(let i=0;i<10;i++){
      const z=4-i*2.2,x=s*(3.2+.28*Math.sin(i));
      stone(g,x,y-.33,z,1.82,.64,1.68,i+28,c[2]);
      if(detail==='reeds'||detail==='bridge')for(let k=0;k<5;k++){const xx=s*(2.65+.45*rng(k,i)),zz=z+.9*rng(k+5,i),h=.48+.66*rng(k+3,i);taperedBranch(g,[[xx,y,zz],[xx+.07,y+h*.42,zz],[xx+.15,y+h,zz]],[.025,.019,.004],mat(0x7f8c57,'leaf'),{segments:8,sides:6,rough:.04});}
    }
  }
}
function ribbon(g,points,width,material){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>V(...p))),ps=[],uv=[],idx=[];
  for(let i=0;i<=80;i++){const t=i/80,a=curve.getPoint(t),d=curve.getTangent(t),normal=V(-d.z,0,d.x).normalize();
    for(const sign of [-1,1]){const v=a.clone().addScaledVector(normal,sign*width*.5);ps.push(...v.toArray());uv.push((sign+1)/2,t*8);}
    if(i){const j=i*2;idx.push(j-2,j,j-1,j-1,j,j+1);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();material.side=THREE.DoubleSide;return put(g,geo,material);
}
function specificDetails(st,g,p,c,seed){
  const y=p.ground,d=p.detail,stoneMat=mat(c[1]),wood=WOOD();
  if(['reading','mosque','carpet','entrance'].includes(d)){
    // Geometric inlays, not sacred writing. Receding interior detail.
    for(const s of [-1,1])for(let j=0;j<5;j++){
      const z=-3.7-j*1.75;const a=put(g,new THREE.TorusGeometry(.27,.027,8,8),stoneMat,s*3.01,y+1.68,z);a.rotation.y=s*Math.PI/2;
      const b=put(g,new THREE.TorusGeometry(.18,.020,8,8),stoneMat,s*2.99,y+1.68,z);b.rotation.set(0,s*Math.PI/2,Math.PI/4);
    }
  }
  if(d==='window'){
    // Join the front window frame into actual masonry, including a lintel.
    const wall=mat(c[2]);
    for(const s of [-1,1])for(let row=0;row<9;row++)for(let i=0;i<4;i++){
      const b=box(g,.70,.37,.53,wall,s*(1.85+i*.70+(row%2)*.055),y+.20+row*.37,-.22,.045);
    }
    box(g,8.1,.85,.60,wall,0,y+3.81,-.20,.065);
  }
  if(d==='fork'){
    const light=mat(0xa48f73,'earth'),dark=mat(0x4c4b43,'earth');
    for(const s of [-1,1])ribbon(g,[[0,y+.035,6],[0,y+.04,1.3],[s*1.5,y+.04,-1.8],[s*3.4,y+.07,-5],[s*5.2,y+.11,-13]],.73,s<0?light:dark);
  }
  if(d==='tracks')ribbon(g,[[.2,y+.025,7],[0,y+.02,1.9],[.1,y+.02,-2.5],[-.9,y+.03,-8],[-2.5,y+.09,-17]],2.2,mat(0x90785a,'earth'));
  if(d==='streams')for(const s of [-1,0,1])ribbon(g,[[s*1.45,y+.005,-1.6],[s*2.6,y+.02,-4.1],[s*3.7,y+.035,-10],[s*4.7,y+.10,-17]],.40,mat(0x557d7d,'water'));
  if(d==='masonry'){
    // Stone blocks and a courtyard foundation visibly support the joined arch.
    box(g,3.94,.19,1.38,mat(c[2]),0,y-.045,0,.065);
    for(const s of [-1,1])for(let j=0;j<4;j++)box(g,.74,.26,.80,stoneMat,s*(2.3+j*.38),y+.13,-2.5-j*.5,.07);
  }
  if(d==='dial'){
    for(let j=0;j<20;j++){const a=j*TAU/20,b=box(g,.17,.024,.43,stoneMat,2.36*Math.sin(a),y+.012,2.36*Math.cos(a),.011);b.rotation.y=a;}
  }
  if(['autumn','grove','spring','flowers','nest','meadow'].includes(d)){
    const lmat=mat(d==='autumn'?0xad7844:0x8d9b62,'leaf');lmat.side=THREE.DoubleSide;
    const ge=leafGeometry(.28,.085,.16),leaves=new THREE.InstancedMesh(ge,lmat,94),o=new THREE.Object3D();
    for(let i=0;i<94;i++){o.position.set((rng(i,seed)-.5)*9,y+.037,-.5-rng(i,seed+2)*9);o.rotation.set(-Math.PI/2,0,rng(i,seed+4)*TAU);o.scale.setScalar(.5+.8*rng(i,seed+7));o.updateMatrix();leaves.setMatrixAt(i,o.matrix);}
    leaves.computeBoundingBox();g.add(leaves);
  }
  if(['time','writing','paper','maps','files'].includes(d)){
    // Flat documents resting on the surrounding workbench, no fake text.
    for(const s of [-1,1]){const desk=box(g,1.64,.12,1.62,wood,s*3.12,y+.65,-1.12,.045);
      for(let i=0;i<4;i++){const a=box(g,.94,.025,.68,mat(i%2?0xc3b39a:0xe2cfad,'paper'),s*3.08,y+.73+i*.033,-1.1,.009);a.rotation.y=(i-1.5)*.12;}}
  }
  if(['oasis','well','palms','grain','pottery','kiln'].includes(d)){
    for(const s of [-1,1])for(let i=0;i<3;i++){
      const x=s*(2.4+i*.47),z=-1.6-i*.78;
      const jar=put(g,new THREE.LatheGeometry([[.17,0],[.28,.13],[.36,.38],[.28,.64],[.16,.72],[.17,.78]].map(a=>new THREE.Vector2(...a)),28),mat(c[1],'earth'),x,y,z);jar.scale.setScalar(.72+.3*rng(i,seed));
    }
  }
  if(d==='bridge'){
    // Attach the small central bridge to abutments and riverbanks.
    for(const s of [-1,1])for(let j=0;j<4;j++)box(g,.62,.27,1.15,stoneMat,s*(1.83+j*.57),y+.25+j*.18,0,.06);
  }
  if(d==='row'||d==='shards'||d==='impact'||d==='rubble'||d==='monolith'){
    for(const s of [-1,1])for(let j=0;j<6;j++)stone(g,s*(2.5+.36*rng(j,seed)),y+.18,-j*1.1,.32,.25,.52,j+seed,c[1]);
  }
}
function extension(st,p,id){
  const g=group(st.s);g.name='V7 world: '+p.detail;st.environmentRoot=g;
  const c=colors[p.grade],y=p.ground,seed=[...id].reduce((a,b)=>a+b.charCodeAt(0),17);sky(st,g,c);
  const water=['ocean','river','shore'].includes(p.setting);
  let ground;
  if(water){
    // Expand the existing animated water plane beyond the frame rather than stacking two coplanar meshes.
    let local=st.water||st.wave;
    if(id==='water')local=null; // original already has its own large wave surface
    if(local&&local.geometry&&id!=='vanishing_footprints'){local.scale.x*=5.8;local.scale.z*=8.0;}
    else if(id!=='water'){st.outerWater=ocean(g);st.outerWater.position.y=y-.14;st.outerWater.material.color.set(c[1]);}
    if(p.setting==='river')banks(g,y,c,p.detail);
    if(p.setting==='shore'){ground=terrain(g,{width:22,depth:18,z:5,y:y-.045,tone:0xa58b69,amplitude:.03,rows:40,flatCenter:true});}
    ridges(g,y,c,seed);
  }else if(['hall','room','desk','workshop','studio'].includes(p.setting)){chamber(g,y,c,p.setting,p.detail);}
  else{
    ground=terrain(g,{width:30,depth:37,z:-8,y:y-.018,tone:c[2],amplitude:['field','desert','forest','canyon'].includes(p.setting)?.19:.05,rows:56,flatCenter:true});
    if(p.setting!=='abstract')scatter(g,ground,{n:105,width:18,depth:19,z:-5,seed,clear:2.15,max:.28,tone:c[1]});
    ridges(g,y,c,seed);
    if(p.setting==='canyon')rockCliffs(g,{width:5.1,depth:14,z:-5,height:4.7,color:c[2],seed});
    if(p.setting==='forest'||(p.setting==='desert'&&['palms','oasis'].includes(p.detail)))trees(g,y,c,seed,p.setting==='desert');
    if(['forest','field'].includes(p.setting)){const foliage=plants(g,y,c,p.detail,seed);if(p.detail==='drought'||p.detail==='wheat')st.fieldGrowth=foliage;}
    if(p.detail==='drought'){crackField(g,ground);st.cracks?.removeFromParent();}
    if(['courtyard','market','city','night'].includes(p.setting))houses(g,y,c,p.detail,seed);
    if(p.setting==='night'){const a=particles(g,150,0xe0e9ff,.042,seed);setParticles(a,(i,x,b,z)=>[(x-.5)*37,3+b*14,-18-z*13],.68);}
    if(p.detail==='tracks'||p.detail==='fork')for(const s of [-1,1])for(let j=0;j<6;j++)stone(g,s*(2+.24*rng(j,seed)),y+.1,-2-j*1.5,.31,.27,.40,j,c[1]);
    if(p.detail==='streams'){const m=mat(0x5e8e91,'water');for(const s of [-1,0,1])curveTube(g,[[s*1.5,y+.06,-1.7],[s*2.6,y+.04,-4.1],[s*3.7,y+.10,-10],[s*4.7,y+.04,-17]],.17,m,false,45);}
    if(p.setting==='abstract'){for(let i=0;i<7;i++){const a=put(g,new THREE.TorusGeometry(3.7+i*.72,.025,6,96),new THREE.MeshBasicMaterial({color:c[1],transparent:true,opacity:.25}));a.position.set(0,y+2.15,-4.5-i*.8);}}
  }
  // Distinct depth cues and moving air, never a floating miniature turntable.
  specificDetails(st,g,p,c,seed);
  st.setDust=particles(g,48,c[4],.028,seed+7);st.setGrade=c;
  st.s.environmentIntensity=.38;return g;
}
function stripBase(st){
  const bases=[];st.s.traverse(o=>{if(o.userData.miniatureBase)bases.push(o);});
  for(const b of bases){b.removeFromParent();b.geometry?.dispose();b.material?.dispose();}
}
function setupCamera(st,baseFov,u,id){
  const cam=st.c,dir=cam.getWorldDirection(V());const d=Math.max(4,cam.position.length());
  const target=cam.position.clone().addScaledVector(dir,d);
  // Original composition used a much wider 1080x1240 viewport. Correct its
  // horizontal field of view for 9:16 before editorial camera moves.
  const adjusted=2*Math.atan(Math.tan(baseFov*Math.PI/360)*1.50)*180/Math.PI;
  cam.fov=cl(adjusted,43,70);
  st.focusTarget=target;st.detailFocus=target.clone();cam.updateProjectionMatrix();
}
export function expandWorlds(props,originals){
  const worlds={...originals};
  for(const [id,p] of Object.entries(WORLD_PROFILES)){
    if(worlds[id])continue;
    const subject=props[id];if(!subject)throw new Error('World profile missing subject '+id);
    worlds[id]={world:true,cinematic:true,description:p.setting+' / '+p.detail,profile:p,
      build(o={}){
        const st=subject.build(o);st.opts=o;st.baseFov=st.c.fov;stripBase(st);extension(st,p,id);return st;
      },
      draw(st,u,q=[],o=st.opts){
        // Legacy non-story props often do not provide a default cue. Supply
        // no fabricated words; just preserve their own animation defaults.
        const t=Math.max(0,u);
        // Some older effects mutate camera and light. Reset authored baseline
        // before seeking, then let their own draw set the exact pose.
        st.c.fov=st.baseFov;
        subject.draw(st,t,Array.from(q||[]),o||{});
        if(st.outerWater)waves(st.outerWater,t,.055);
        if(id==='ancient_city'&&st.sun){st.sun.position.set(st.sun.position.x*5.4,st.sun.position.y*2.8+2,-19);st.sun.scale.setScalar(2.4);}
        if(id==='river_basket'&&st.basket)st.basket.position.y+=.14;

        if(st.fieldGrowth){
          const speed=Number.isFinite(o?._duration)?cl(5.2/Math.max(.45,o._duration),.8,3.2):1;
          const k=smooth((Number.isFinite(q[0])?q[0]*speed:t*speed-.65)/(p.detail==='drought'?3.4:2.9));
          st.fieldGrowth.scale.y=Math.max(.002,k);st.fieldGrowth.position.y=p.ground*(1-st.fieldGrowth.scale.y);
        }
        setParticles(st.setDust,(i,a,b,c)=>[(a-.5)*12+Math.sin(t*.33+i)*.15,p.ground+((b+t*.038)%1)*6,(c-.5)*8-1],.18);
        const cc=st.setGrade;st.mainLight.color.set(cc[3]);st.rimLight.color.set(cc[4]);
        setupCamera(st,st.baseFov,t,id);
      }
    };
  }
  if(Object.keys(worlds).length!==Object.keys(props).length)throw Error('V7 world catalogue incomplete');
  return worlds;
}
