// V4 world-scale symbolic cinematography. Original local procedural assets.
// Pure time-driven poses; no frame-history, network, external model or texture.
import {THREE,V,TAU,cl,lerp,smooth,rng,group,put,box,sphere,cyl,rock,organic,WOOD,BARK,EARTH,STONE,GOLD,leafGeometry,taperedBranch,curveTube,particles,setParticles,storyStage,phase,FX,QUALITY,rb} from './core3d.js';
import {oliveTree,poseOlive,woodenHull,waxBody,waxFlame,inflatedRelief} from './natural3d.js';

const qphase=(q,t,start,dur)=>smooth(phase(q,t,0,start,dur));
const col=(v)=>new THREE.Color(v);
const color=(a,b,t)=>col(a).lerp(col(b),t);
const noise=(x,z)=>.52*Math.sin(x*1.41+z*.83)+.29*Math.sin(x*3.71-z*2.47+.6)+.19*Math.cos(x*8.6+z*6.4);
function camera(st,p,target){st.c.position.set(...p);st.c.lookAt(...target);st.focusTarget=V(...target);}
function world(opts={},sky=0x263a3d){
  const st=storyStage({fov:48,distance:8,height:2,target:0,ambient:.38});
  st.s.background=col(sky);st.s.fog=new THREE.FogExp2(sky,.047);
  st.s.environmentIntensity=.24;st.mainLight.intensity=2.4;st.mainLight.color.set(0xe7e2ce);
  st.mainLight.position.set(-4,6,3);st.rimLight.position.set(4,4,-6);st.rimLight.intensity=2.1;
  st.rimLight.color.set(0xe5ba80);st.key.intensity=0;
  const g=new THREE.SphereGeometry(48,48,24),pts=g.attributes.position;
  g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(pts.count*3),3));
  st.sky=put(st.s,g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,toneMapped:false}));
  st.sky.userData.worldSky=true;st.sky.frustumCulled=false;paintSky(st,0);
  return st;
}
function paintSky(st,k){
  const p=st.sky.geometry.attributes.position,c=st.sky.geometry.attributes.color,
    horizon=color(0x415459,0xa58665,k),zenith=color(0x263644,0x42574c,k),gold=color(0x6c8b8c,0xe4bc7a,k);
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)/48,x=p.getX(i)/48,z=p.getZ(i)/48;
    const a=cl(Math.abs(y)*1.75),glow=Math.pow(Math.max(0,-z*.91+x*.28),4)*Math.exp(-Math.pow((y-.08)*4.7,2))*.68;
    const cc=horizon.clone().lerp(zenith,smooth(a)).lerp(gold,glow);c.setXYZ(i,cc.r,cc.g,cc.b);
  }c.needsUpdate=true;
}
function skyShift(st,a,b,t){const c=color(a,b,t);st.s.background.copy(c);st.s.fog.color.copy(c);paintSky(st,t);}
function sun(st,t,storm=0){st.mainLight.color.copy(color(0x98b8d0,0xffd2a0,t));st.mainLight.intensity=1.85+1.85*t;st.rimLight.color.copy(color(0x9cb8ce,0xffc97c,t));st.rimLight.intensity=1.15+2.1*t;st.s.environmentIntensity=.30+.23*t;skyShift(st,0x263940,0x917658,t);st.s.fog.density=.045+.024*storm;}
function terrain(parent,{width=24,depth=32,y=-1.56,z=-8,seed=3,amplitude=.33,tone=0x65533e,rows=85,flatCenter=false}={}){
  const geo=new THREE.PlaneGeometry(width,depth,rows,rows).rotateX(-Math.PI/2);
  const p=geo.attributes.position,uv=geo.attributes.uv,colors=[],dark=col(tone),light=col(tone).multiplyScalar(1.42);
  const heightAt=(x,zz)=>{const r=Math.hypot(x,zz),t=flatCenter?smooth((r-1.65)/2.3):1;return y+amplitude*t*noise(x+seed,zz);};
  for(let i=0;i<p.count;i++){const x=p.getX(i),zz=p.getZ(i)+z;p.setY(i,heightAt(x,zz)-y);uv.setXY(i,x*.53,zz*.53);const c=dark.clone().lerp(light,cl(.4+.48*noise(x*1.7,zz*1.7)));colors.push(c.r,c.g,c.b);}
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const mat=organic(0xffffff,.98,'earth');mat.vertexColors=true;const m=put(parent,geo,mat,0,y,z);return {m,heightAt};
}
function sculptedStone(seed=1,detail=3){
  const src=new THREE.IcosahedronGeometry(1,detail),p=src.attributes.position,coords=[],ids=[],map=new Map();
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),key=[x,y,z].map(v=>Math.round(v*100000)).join(',');let j=map.get(key);
    if(j===undefined){j=coords.length/3;map.set(key,j);const n=1+.13*Math.sin(x*4.4+seed)+.11*Math.cos(y*7.1-z*3.3+seed)+.07*Math.sin((x+z)*11.3+y*5.4)+.03*Math.sin((x-y+z)*23);coords.push(x*n,y*n*.82,z*n);}
    ids.push(j);
  }src.dispose();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));g.setIndex(ids);
  const uv=[];for(let i=0;i<coords.length;i+=3)uv.push(Math.atan2(coords[i+2],coords[i])/TAU+.5,Math.asin(cl(coords[i+1]/1.25,-1,1))/Math.PI+.5);
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
function scatter(parent,ground,{n=180,width=14,depth=19,z=-4,seed=9,min=.035,max=.42,clear=1.35,tone=0x7f7060}={}){
  const g=sculptedStone(seed,3),m=organic(tone,.96,'stone'),inst=new THREE.InstancedMesh(g,m,n),o=new THREE.Object3D();
  for(let i=0;i<n;i++){
    let x=(rng(i,seed)-.5)*width,zz=z+(rng(i,seed+3)-.5)*depth;
    if(Math.hypot(x,zz)<clear)x=Math.sign(x||1)*(clear+.2);
    const s=min+(max-min)*rng(i,seed+8)**2;o.position.set(x,ground.heightAt(x,zz)+s*.16,zz);o.scale.set(s*(.7+rng(i,seed+1)),s*(.35+.53*rng(i,seed+7)),s);o.rotation.set(rng(i,seed+4),TAU*rng(i,seed+5),.4*rng(i,seed+6));o.updateMatrix();inst.setMatrixAt(i,o.matrix);inst.setColorAt(i,col(0xffffff).multiplyScalar(.58+.48*rng(i,seed+20)));
  }inst.computeBoundingBox();inst.computeBoundingSphere();parent.add(inst);return inst;
}
function blockBatch(parent,w,h,d,r,material,poses){
  const a=new THREE.InstancedMesh(rb(w,h,d,r),material,poses.length),o=new THREE.Object3D();
  poses.forEach((p,i)=>{o.position.set(...p.p);o.rotation.set(...(p.r||[0,0,0]));o.scale.set(...(p.s||[1,1,1]));o.updateMatrix();a.setMatrixAt(i,o.matrix);a.setColorAt(i,col(0xffffff).multiplyScalar(.66+.32*rng(i,17)));});
  a.computeBoundingBox();a.computeBoundingSphere();parent.add(a);return a;
}
function smallLeaf(length=.19,width=.045){
  const p=[],uv=[],idx=[],L=6,C=2;
  for(let i=0;i<=L;i++){const t=i/L,w=Math.max(.001,Math.sin(t*Math.PI)*width);for(let j=0;j<=C;j++){
    const x=j-1;p.push(x*w,t*length,.10*length*t*t-.15*w*Math.abs(x));uv.push(j/C,t);
    if(i&&j){const a=i*(C+1)+j,b=a-C-1;idx.push(b-1,b,a-1,b,a,a-1);}
  }}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function distantRidges(g,base=-1.55){for(let i=0;i<15;i++){let m=put(g,sculptedStone(i+3,3),organic(0x4e504a,.97,'stone'));let x=(i-7)*2.4; m.position.set(x,base-1.3,-12-2*rng(i,6));m.scale.set(3.6+.8*rng(i,8),2.1+2.4*rng(i,7),3.5);m.rotation.y=i*.48;}}
function air(st,seed=1,n=65){st.air=particles(st.G,n,0xd2b997,.035,seed);}
function airPose(st,u,k=.2){if(st.air)setParticles(st.air,(i,a,b,c)=>[(a-.5)*9+Math.sin(u*.4+i)*.24,-1.3+((b+u*.075)%1)*6,(c-.5)*7],k);}
function rockCliffs(g,{width=3,depth=12,z=-5,height=5,color=0x655849,seed=1}={}){
  const m=organic(color,.98,'stone');
  for(const s of [-1,1])for(let i=0;i<11;i++){
    const x=s*(width+.35*rng(i,seed+s)),zz=z+(i-5)*depth/10;
    const a=put(g,sculptedStone(seed+i*13+s,3),m,x,-1.56+height*.12,zz);
    a.scale.set(1.45+.6*rng(i,seed+14),height*(.52+.34*rng(i,seed+3)),1.24+.62*rng(i,seed+9));a.rotation.set(.1*rng(i),rng(i,seed+1)*3,.19*s);
  }
}
function worldProp(build,draw,focus){
  return {cinematic:true,world:true,description:'Immersive cinematic environment',
    build(o={}){const st=world(o);st.opts=o;build(st,st.G,o);return st;},
    draw(st,u,q=[],o=st.opts){const speed=Number.isFinite(o?.speed)?cl(o.speed,.1,4):Number.isFinite(o?._duration)?cl(5.2/Math.max(.45,o._duration),.8,3.2):1;u=Math.max(0,u)*speed;q=Array.from(q||[],v=>v*speed);draw(st,u,q,o||{});if(focus)st.detailFocus=V(...focus);},
  };
}

// Tree: replace the little disk with a deep landscape, improve branch silhouette
// and add thousands of small leaf surfaces; roots remain grounded during wind.
function oldOliveEnvironment(st,g){
  const ground=terrain(g,{tone:0x625044,flatCenter:true});scatter(g,ground,{clear:1.8,n:225});distantRidges(g);
  st.tree=oliveTree(g);
  st.tree.branches.forEach(({branch},i)=>{const f=.82+.30*rng(i,39);branch.scale.set(f,.81+.41*rng(i,41),f);branch.position.x+=.035*Math.sin(i*2.4);});
  // The original olive geometry is useful: retain roots, limbs, leaf batches.
  // Remove ONLY the miniature ground and scattered disk chips.
  st.tree.patch.removeFromParent();
  st.tree.patch.geometry.dispose();st.tree.patch.material.dispose();
  // Existing patch debris is the next child and uses an InstancedMesh parented directly.
  const oldChips=g.children.find(m=>m.isInstancedMesh&&m.count===54);
  if(oldChips){oldChips.removeFromParent();oldChips.geometry.dispose();oldChips.material.dispose();}
  const bark=BARK(),tree=st.tree.tree;
  // Gnarled basal trunk ridges, hollows and asymmetric side limbs.
  for(let j=0;j<7;j++){
    const a=j*TAU/7;const r=.22+.025*rng(j);taperedBranch(tree,[[Math.cos(a)*r,.02,Math.sin(a)*r],[Math.cos(a)*.22-.13,.46,Math.sin(a)*.19],[Math.cos(a+.6)*.14-.04,1.03,Math.sin(a+.6)*.14],[.08,1.45,-.01]],[.09,.07,.043,.008],bark,{segments:27,sides:10,rough:.24,seed:j+19});
  }
  const leafMat=organic(0x89986c,.86,'leaf');leafMat.side=THREE.DoubleSide;
  const geo=smallLeaf(),o=new THREE.Object3D();
  st.tree.branches.forEach(({branch,a},i)=>{
    const inst=new THREE.InstancedMesh(geo,leafMat,150);
    // Leaves distributed on small branching twigs around each existing crown.
    for(let j=0;j<150;j++){
      const r=.56+.66*rng(j,i+30),ang=a+(rng(j,i+8)-.5)*1.06;
      o.position.set(Math.cos(ang)*r,.30+.81*rng(j,i+12),Math.sin(ang)*r);
      o.scale.setScalar(.50+.66*rng(j,i+2));o.rotation.set(rng(j,i+6)*3.1,a+j*2.399,rng(j,i+13)*TAU);o.updateMatrix();
      inst.setMatrixAt(j,o.matrix);inst.setColorAt(j,col(0xffffff).multiplyScalar(.65+.45*rng(j,i+3)));
    }inst.computeBoundingBox();inst.computeBoundingSphere();branch.add(inst);
  });air(st,31,90);
}
function crackField(g,ground){
  // Irregular earthen plates separated by actual gaps rather than raised black tubes.
  const R=3.5,sites=Array.from({length:68},(_,i)=>{const a=i*2.399,r=R*Math.sqrt((i+.5)/68);return [Math.cos(a)*r,Math.sin(a)*r];});
  const boundary=Array.from({length:40},(_,i)=>[Math.cos(i*TAU/40)*R,Math.sin(i*TAU/40)*R]);
  const ps=[],uv=[],colors=[],idx=[],earth=organic(0xffffff,.98,'earth');earth.vertexColors=true;
  for(let i=0;i<sites.length;i++){
    const [x,z]=sites[i];let poly=boundary.slice();
    for(let j=0;j<sites.length&&poly.length;j++)if(i!==j){
      const [a,b]=sites[j],dx=a-x,dz=b-z,fn=p=>(p[0]-(a+x)/2)*dx+(p[1]-(b+z)/2)*dz,next=[];
      for(let k=0;k<poly.length;k++){const v=poly[k],w=poly[(k+1)%poly.length],fv=fn(v),fw=fn(w);if(fv<=0)next.push(v);if((fv<=0)!==(fw<=0)){const t=fv/(fv-fw);next.push([lerp(v[0],w[0],t),lerp(v[1],w[1],t)]);}}poly=next;
    }
    const r=Math.hypot(x,z);if(poly.length<3||r>R-.38)continue;
    const cc=color(0x8d6748,0xb18c66,rng(i,31)),start=ps.length/3;
    function vertex(a,b,h){ps.push(a,ground.heightAt(a,b)+h,b);uv.push(a*.8,b*.8);colors.push(cc.r,cc.g,cc.b);}
    vertex(x,z,.045+.024*rng(i,32));
    poly.forEach(([a,b])=>{const k=.947+.022*rng(i,33);vertex(lerp(x,a,k),lerp(z,b,k),.019+.008*rng(i,34));});
    for(let j=0;j<poly.length;j++)idx.push(start,start+1+(j+1)%poly.length,start+1+j);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();put(g,geo,earth);
}
function succulent(g){
  const p=group(g),leaf=organic(0x81a567,.76,'leaf');leaf.side=THREE.DoubleSide;
  const stemMat=organic(0x667c36,.81,'leaf'),stem=taperedBranch(p,[[0,0,0],[.03,.35,0],[-.08,.72,.03],[.11,1.11,0],[.15,1.51,-.02]],[.045,.04,.025,.015,.004],stemMat,{segments:40,sides:12,rough:.02});
  const leaves=[];for(let i=0;i<7;i++){const l=group(p),angle=i*2.399;const len=.54+.18*rng(i,9);l.position.set(.03,.27+i*.175,0);l.rotation.y=angle;l.rotation.z=-1.05+.14*rng(i,21);put(l,leafGeometry(len,.18,.43),leaf);taperedBranch(l,[[0,0,0],[0,len*.46,len*.07],[0,len*.93,len*.32]],[.012,.006,.001],stemMat,{segments:9,sides:6});leaves.push(l);}
  return {p,stem,leaves};
}
function ocean(g){const geo=new THREE.PlaneGeometry(34,45,128,140).rotateX(-Math.PI/2);const mat=organic(0x25474e,.29,'water');mat.metalness=.32;mat.envMapIntensity=1.2;const m=put(g,geo,mat,0,-1.5,-12);return m;}
function waves(m,u,amp){const p=m.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,amp*(.72*Math.sin(x*.99+z*1.2-u*2.7)+.28*Math.cos(x*2.2-z*.8+u*3.1)+.09*Math.sin(z*6.5+x*5-u*4)));}p.needsUpdate=true;m.geometry.computeVertexNormals();}
function foam(st,u,k){setParticles(st.foam,(i,a,b,c)=>{const x=(a-.5)*8,z=(c-.5)*9,xx=x+u*.14,zz=z+u*.25;return [xx,-1.35+k*.42*Math.sin(xx*.99+(zz+12)*1.2-u*2.7)+b*.15,zz]},k*.7);}
function heartShape(){const s=new THREE.Shape();s.moveTo(0,-1.25);s.bezierCurveTo(-.40,-.76,-1.62,-.25,-1.57,.66);s.bezierCurveTo(-1.55,1.55,-.46,1.65,0,.82);s.bezierCurveTo(.46,1.65,1.55,1.55,1.57,.66);s.bezierCurveTo(1.62,-.25,.4,-.76,0,-1.25);return s;}
export const WORLD_PROPS={
 tree_storm:worldProp(oldOliveEnvironment,(st,u,q,o)=>{
   const k=qphase(q,u,2.35,2.0);poseOlive(st.tree,u,1-k,o);sun(st,k,1-k);airPose(st,u,.14+.25*k);
   camera(st,[4.0-.42*k+.25*Math.sin(u*.35),1.3+.32*k,8.5-.35*k],[0,.48+.16*k,0]);
 },[0,-.89,0]),
 seed_grow:worldProp((st,g)=>{
   const ground=terrain(g,{width:16,depth:22,z:-6,y:-1.56,flatCenter:true,amplitude:.18,tone:0x85664b});scatter(g,ground,{clear:.8,max:.19,n:125});crackField(g,ground);distantRidges(g);
   st.plant=succulent(g);st.plant.p.position.y=-1.56;const seed=sphere(g,.14,organic(0x694934,.95,'wood'),0,-1.43,0);seed.scale.set(.64,.68,1.45);st.seed=seed;air(st,12,48);
 },(st,u,q)=>{
   const k=qphase(q,u,.7,3.35);st.plant.p.visible=k>.003;st.plant.p.scale.setScalar(Math.max(.001,lerp(.04,1.28,k)));st.plant.p.rotation.z=.045*FX.wind(u);
   st.plant.leaves.forEach((l,i)=>{const x=smooth((k-.12-i*.095)/.32);l.scale.setScalar(Math.max(.001,x));l.visible=x>.001;});
   st.seed.visible=k<.72;st.seed.scale.set(.64*(1-k),.68*(1-k),1.45*(1-k));
   sun(st,.22+.65*k);airPose(st,u,.24*k);camera(st,[2.3-.7*k,.05+.65*k,4.8+.4*k],[0,-1.14+.78*k,0]);
 },[0,-1.35,0]),
 tunnel_light:worldProp((st,g)=>{
   terrain(g,{width:16,depth:32,z:-8,flatCenter:true,tone:0x594c41,amplitude:.08});
   // Barrel vault built from individually weathered tapered stone voussoirs.
   const wall=organic(0x786957,.93,'stone');
   const arch=[],side=[];
   for(let j=0;j<20;j++){
     const zz=2.3-j*.69;
     for(let i=0;i<13;i++){const a=i*Math.PI/12,x=2.28*Math.cos(a),y=.30+2.28*Math.sin(a);arch.push({p:[x,y,zz],r:[0,.025*Math.sin(i+j),a-Math.PI/2]});}
     for(const s of [-1,1])for(let r=0;r<3;r++)side.push({p:[s*2.3,-1.24+r*.58,zz]});
   }
   blockBatch(g,.62,.65,.76,.10,wall,arch);blockBatch(g,.54,.58,.76,.055,wall,side);
   st.end=put(g,new THREE.PlaneGeometry(7,7),new THREE.MeshBasicMaterial({color:0xf3c590,toneMapped:false}),0,.65,-12.1);
   st.sky.visible=false;const glow=new THREE.PointLight(0xffc57b,55,22,1.4);glow.position.set(0,.25,-10.7);st.exitLight=glow;st.s.add(glow);
   st.s.fog.density=.023;air(st,44,85);
 },(st,u,q)=>{
   const k=qphase(q,u,.8,3.2);st.mainLight.intensity=.7;st.s.environmentIntensity=.12;st.exitLight.intensity=20+65*k;airPose(st,u,.21+.2*k);camera(st,[.16*(1-k),.14,6.6-7.4*k],[0,.08,-12]);
 },[0,.1,-5]),
 candle_hope:worldProp((st,g)=>{
   terrain(g,{width:15,depth:20,z:-6,flatCenter:true,tone:0x433b31,amplitude:.045});rockCliffs(g,{width:4,depth:10,z:-6,height:3.5,color:0x49453f});
   const wax=organic(0xdcc9a0,.86,'wax');st.cand=group(g);st.cand.position.y=-1.56;
   st.body=waxBody(st.cand,1.80,wax);st.flame=waxFlame(st.cand);st.flame.position.y=1.85;
   taperedBranch(st.cand,[[0,1.74,0],[.02,1.83,0],[.04,1.93,.015]],[.019,.018,.010],organic(0x261d17,.93,'wood'),{segments:12,sides:8});
   // Actual tapering wax rivulets integrated down the surface (not floating blobs).
   for(let i=0;i<8;i++){const a=i*2.399,xx=.339*Math.cos(a),zz=.339*Math.sin(a),len=.16+.57*rng(i,3);taperedBranch(st.cand,[[xx,1.76,zz],[xx*1.055,1.68,zz*1.055],[xx*1.08,1.76-len,zz*1.08]],[.061,.036,.008],wax,{segments:18,sides:11,rough:.04,seed:i});}
   st.flameLight=new THREE.PointLight(0xffb662,0,8,1.6);st.flameLight.position.set(0,.61,0);st.s.add(st.flameLight);st.sky.visible=false;st.s.background.set(0x101815);st.s.fog.color.set(0x101815);air(st,81,44);
 },(st,u,q)=>{
   const k=qphase(q,u,.9,.7);st.flame.visible=k>.005;st.flame.scale.set(Math.max(.001,k*.82),Math.max(.001,k*FX.burn(u)),Math.max(.001,k*.82));st.flame.rotation.z=.095*Math.sin(u*6);
   st.flameLight.intensity=16*k*FX.burn(u);st.mainLight.intensity=.68;st.rimLight.intensity=1.15;st.s.environmentIntensity=.14;airPose(st,u,.18*k);camera(st,[1.75-.15*k,.5,4.9-.65*k],[0,-.24,0]);
 },[0,.32,0]),
 sunrise_hope:worldProp((st,g)=>{
   const ground=terrain(g,{width:44,depth:48,z:-15,y:-1.56,tone:0x665644,amplitude:.7});scatter(g,ground,{width:16,depth:24,z:-8,n:170,max:.66});distantRidges(g);
   st.sun=sphere(g,1.10,new THREE.MeshBasicMaterial({color:0xffd496,toneMapped:false}),-.25,-.4,-21);air(st,13,65);
 },(st,u,q)=>{const k=qphase(q,u,.65,3.4);sun(st,k);st.sun.position.y=1.8+7*k;airPose(st,u,.30*k);camera(st,[1.2-.4*k,1.2+.55*k,7.2],[0,1.6,-15]);},[0,.3,-9]),
 ark_storm:worldProp((st,g)=>{
   st.sea=ocean(g);st.ark=group(g);woodenHull(st.ark,{width:1.08,length:2.15,depth:.68});
   const wood=WOOD(),dark=organic(0x523928,.91,'wood');
   for(let i=0;i<15;i++)for(const s of [-1,1]){const z=-1.65+i*.235;box(st.ark,.09,.42,.10,wood,s*.90*Math.pow(Math.sin((z+2.15)/4.3*Math.PI),.7),.40,z,.02);}
   for(const s of [-1,1]){curveTube(st.ark,Array.from({length:30},(_,i)=>{const t=i/29;return [s*1.04*Math.pow(Math.sin(t*Math.PI),.7),.63+.08*(t-.5)**2,-2.08+4.16*t]}),.061,dark,false,45);}
   for(let i=0;i<10;i++){box(st.ark,1.42,.08,1.94,wood,0,.24+i*.083,-.12,.015);}
   for(const s of [-1,1]){
     for(let i=0;i<16;i++){const z=-1.15+i*.14,b=box(st.ark,.91,.062,.15,dark,s*.38,1.25,z,.014);b.rotation.z=-s*.35;}
     for(let i=0;i<3;i++){box(st.ark,.04,.22,.25,organic(0x28251f,.94,'wood'),s*.724,.83,-.65+i*.53,.012);}
   }
   st.foam=particles(g,200,0xc5dfdf,.065,56);air(st,14,100);
 },(st,u,q)=>{
   const k=qphase(q,u,2.4,2.5),a=.14+.49*(1-k);waves(st.sea,u,a);foam(st,u,1-k*.65);sun(st,k,1-k);
   st.ark.position.set(.12*Math.sin(u*.8),-1.0+.25*(1-k)*Math.sin(u*2.3),0);
   st.ark.rotation.set(.15*(1-k)*Math.sin(u*2.4),.36+.17*Math.sin(u*.6),.22*(1-k)*Math.sin(u*3.1));
   st.mainLight.intensity+=.45;st.rimLight.intensity+=.45;
   airPose(st,u,.1);camera(st,[5.0-.55*k,1.9+1.2*k,7.8],[0,-.16,0]);
 },[0,-.2,0]),
 parting_sea:worldProp((st,g)=>{
   terrain(g,{width:18,depth:34,z:-8,flatCenter:true,tone:0xa48c6b,amplitude:.07});
   st.walls=[-1,1].map(s=>{
     const N=90,M=40,geo=new THREE.BufferGeometry(),ps=[],uv=[],idx=[];
     for(let j=0;j<=N;j++)for(let i=0;i<=M;i++){ps.push(0,0,-19+25*j/N);uv.push(j/N*8,i/M*2);if(i&&j){const a=j*(M+1)+i,b=a-M-1;idx.push(b-1,a-1,b,b,a-1,a);}}
     geo.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(ps.length),3));geo.setIndex(idx);
     const m=organic(0xffffff,.25,'water');m.vertexColors=true;m.side=THREE.DoubleSide;m.metalness=.22;m.clearcoat=.48;m.envMapIntensity=1.4;
     const a=put(g,geo,m);a.frustumCulled=false;return {a,N,M,s,foam:particles(g,180,0xb9e2e4,.054,12+s)};
   });air(st,18,45);
 },(st,u,q)=>{
   const k=qphase(q,u,.75,2.45);sun(st,.24+.65*k,.8*(1-k));
   st.walls.forEach(({a,N,M,s,foam})=>{
     const p=a.geometry.attributes.position,colors=a.geometry.attributes.color;
     for(let j=0;j<=N;j++)for(let i=0;i<=M;i++){
       const v=i/M,t=cl(v/.72),outer=cl((v-.72)/.28),z=-19+25*j/N,h=(.74+3.85*k)*(1+.10*Math.sin(z*1.2-u*2.9));
       const edge=.22+1.4*k+.16*Math.sin(z*1.8-u*2.9),curl=1.13*t*t+outer*3.8;
       const wave=.22*Math.sin(z*2.6+t*6-u*3.7),j0=j*(M+1)+i;
       p.setXYZ(j0,s*(edge+curl+wave),-1.57+t*h-.75*outer+.11*Math.sin(z*4+t*9-u*4),z);
       const foamBand=Math.exp(-Math.pow((v-.72)*14,2))*(.48+.40*Math.pow(.5+.5*Math.sin(z*5.7-u*4.1),3));
       const c=color(0x346a76,0x95c6c8,t*.67).lerp(col(0xe1e9da),foamBand);colors.setXYZ(j0,c.r,c.g,c.b);
     }
     p.needsUpdate=true;colors.needsUpdate=true;a.geometry.computeVertexNormals();
     setParticles(foam,(i,a,b,c)=>{const z=-18+24*c,h=(.74+3.85*k)*(1+.10*Math.sin(z*1.2-u*2.9));return [s*(.22+1.4*k+1.13+.22*Math.sin(z*2.6+6-u*3.7)-b*.30),-1.57+h+.14*Math.sin(u*4+i)+a*.36,z];},.25+.5*k);
   });airPose(st,u,.15);camera(st,[.05,1.1,7.2-2.1*k],[0,.48,-10]);
 },[0,.1,-5]),
 ancient_cave:worldProp((st,g)=>{
   terrain(g,{width:20,depth:30,z:-8,flatCenter:true,tone:0x5e4c3c,amplitude:.17});rockCliffs(g,{width:3.4,depth:17,z:-5,height:6,color:0x584d43});
   const wall=organic(0x5c534a,.99,'stone');
   for(let row=0;row<12;row++)for(let i=0;i<7;i++){const a=i*Math.PI/6,m=put(g,sculptedStone(row*7+i+11,3),wall,3.35*Math.cos(a),.5+3.2*Math.sin(a),2.5-row*1.28);m.scale.set(1.9,1.3,1.5);m.rotation.set(rng(i,row),rng(row,i),a);}
   st.sky.visible=false;const m=new THREE.PointLight(0xffc58b,130,22,1.5);m.position.set(.1,.5,-13);st.s.add(m);st.light=m;st.open=put(g,new THREE.PlaneGeometry(6,7),new THREE.MeshBasicMaterial({color:0xe9b980,toneMapped:false}),0,1,-14.3);air(st,19,65);
 },(st,u,q)=>{const k=qphase(q,u,1,2.7);st.mainLight.intensity=.66;st.rimLight.intensity=.4;st.s.environmentIntensity=.13;st.light.intensity=37+100*k;st.s.fog.density=.025;airPose(st,u,.25+.2*k);camera(st,[.12,.4,6.8-3.7*k],[0,.3,-14]);},[0,.4,-8]),
 heart_heal:worldProp((st,g)=>{
   terrain(g,{width:16,depth:22,z:-7,y:-2.15,tone:0x494a44,flatCenter:true,amplitude:.13});rockCliffs(g,{width:4.5,depth:12,z:-6,height:4.5,color:0x39443e});
   const stone=organic(0x777d78,.96,'stone');st.h=group(g);
   // Continuous irregular split: both sides share the exact same edge.
   const seam=[[0,-1.25],[.085,-.8],[-.10,-.43],[.14,-.09],[-.09,.23],[.10,.51],[0,.82]];
   st.pieces=[-1,1].map(s=>{const sh=new THREE.Shape();sh.moveTo(0,-1.25);sh.bezierCurveTo(s*.40,-.76,s*1.62,-.25,s*1.57,.66);sh.bezierCurveTo(s*1.55,1.55,s*.46,1.65,0,.82);for(const [x,y] of seam.slice(0,-1).reverse())sh.lineTo(x,y);sh.closePath();return inflatedRelief(st.h,sh,.85,stone,100);});
   st.whole=inflatedRelief(st.h,heartShape(),.95,stone,100);st.whole.visible=false;
   const gold=GOLD();st.seam=curveTube(st.h,seam.map(([x,y],i)=>[x,y,[.05,.31,.43,.49,.48,.38,.06][i]]),.028,gold,false,65);
   st.sparks=particles(g,72,0xe7be70,.045,33);air(st,45,60);
 },(st,u,q)=>{
   const k=qphase(q,u,.65,2.25);st.pieces.forEach((p,i)=>{const s=i?1:-1;p.position.x=s*.58*(1-k);p.rotation.z=s*.22*(1-k);p.visible=k<.985;});
   st.whole.visible=k>=.985;st.seam.visible=k>=.985;st.h.rotation.y=.15+.12*Math.sin(u*.42);st.h.position.y=-.38;
   setParticles(st.sparks,(i,a,b,c)=>[(a-.5)*.9*k,b*2.6-1.25,.60+c*.7],.7*Math.sin(k*Math.PI));sun(st,.18+.6*k);airPose(st,u,.23);camera(st,[.27,1.0,6.75],[0,.05,0]);
 },[0,.0,.35]),
 ancient_well:worldProp((st,g)=>{
   const ground=terrain(g,{width:26,depth:34,z:-9,tone:0x9b805b,flatCenter:true,amplitude:.21});scatter(g,ground,{clear:2,n:160});distantRidges(g);
   const m=organic(0x927d61,.98,'stone');for(let row=0;row<8;row++)for(let j=0;j<19;j++){const a=(j+.5*(row%2))*TAU/19;const r=1.25+.025*Math.sin(j*7+row);const b=box(g,.40+.04*rng(j,row),.24,.42,m,r*Math.cos(a),-1.43+row*.224,r*Math.sin(a),.07);b.rotation.y=Math.PI/2-a;b.rotation.z=.027*Math.sin(j+row);}
   const water=cyl(g,1.04,1.04,.03,organic(0x274a4b,.25,'water'),0,-1.52,0);water.material.metalness=.22;
   st.bucket=group(g);const wood=WOOD();for(let i=0;i<18;i++){const a=i*TAU/18,b=box(st.bucket,.105,.53,.07,wood,.27*Math.cos(a),0,.27*Math.sin(a),.012);b.rotation.y=Math.PI/2-a;}cyl(st.bucket,.26,.26,.045,wood,0,-.27,0);
   for(const y of [-.2,.2]){const ring=put(st.bucket,new THREE.TorusGeometry(.29,.022,10,60),organic(0x45433b,.8,'metal'),0,y,0);ring.rotation.x=Math.PI/2;}
   st.rope=cyl(g,.022,.022,1,organic(0x97815f,.96,'cloth'));air(st,22,63);
 },(st,u,q)=>{const k=qphase(q,u,.55,2.8),y=1.52-2.45*k;st.bucket.position.set(0,y,0);st.bucket.rotation.y=.33*Math.sin(u*2);st.rope.position.y=(y+3.4)/2;st.rope.scale.y=3.4-y;sun(st,.55);airPose(st,u,.27);camera(st,[3.1-.6*k,3.1+.25*k,6.4],[0,-.58,0]);},[0,-.62,0])
};

export {terrain,scatter,sculptedStone,distantRidges,rockCliffs,crackField,blockBatch,ocean,waves};
