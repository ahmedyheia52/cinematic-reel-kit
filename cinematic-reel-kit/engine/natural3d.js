// Organic, locally generated art assets for symbolic storytelling, V2.
// The prop API stays synchronous and seekable. No downloaded models/textures.
import {THREE,V,TAU,cl,lerp,smooth,out3,rng,group,put,box,cyl,sphere,link,curveTube,
  organic,BARK,WOOD,EARTH,LEAF,GOLD,INK,mat} from './core3d.js';
// (Keep the model builders independent of the scene/timeline engine.)
import {taperedGeometry,taperedBranch,leafGeometry,leafMesh,terrainPatch,debris,
  surfaceMaps,sculpt,torus,lightMat,QUALITY,FX} from './core3d.js';

function foliageBatch(parent,clusters,seed,m,geo){
  const N=clusters.length*48,im=new THREE.InstancedMesh(geo,m,N),o=new THREE.Object3D();
  const col=new THREE.Color();let i=0;
  for(const c of clusters)for(let j=0;j<48;j++,i++){
    const a=j*2.399+seed,b=1-2*(j+.5)/48,rr=Math.sqrt(Math.max(0,1-b*b)),r=.18+.78*rng(i,seed);
    o.position.set(c.x+Math.cos(a)*rr*r*.53,c.y+b*r*.35,c.z+Math.sin(a)*rr*r*.49);
    const scale=.65+.65*rng(i+82,seed);o.scale.set(scale,scale*(.85+.4*rng(i+2,seed)),scale);
    o.rotation.set(-.95+(rng(i+4,seed)-.5)*2.6,a*.83,TAU*rng(i+90,seed));
    o.updateMatrix();im.setMatrixAt(i,o.matrix);
    const f=rng(i+109,seed);col.setRGB(.36+.42*f,.52+.38*f,.24+.38*f);im.setColorAt(i,col);
  }
  im.instanceMatrix.needsUpdate=true;im.computeBoundingBox();im.computeBoundingSphere();parent.add(im);return im;
}

export function oliveTree(parent){
  const patch=terrainPatch(parent,2.02,-1.56,.33,EARTH(),17);debris(parent,1.94,54,-1.56,17);
  const roots=group(parent);roots.position.y=-1.56;
  const bark=BARK();
  for(let i=0;i<9;i++){
    const a=i*TAU/9+.2*rng(i),r=.66+.77*rng(i+3);
    taperedBranch(roots,[[0,.09,0],[Math.cos(a)*.29,.08,Math.sin(a)*.29],[Math.cos(a+.08)*r*.68,-.016,Math.sin(a+.08)*r*.68],[Math.cos(a)*r,-.06,Math.sin(a)*r]],[.13,.095,.047,.004],bark,{segments:16,sides:9,seed:i,rough:.10});
  }
  const tree=group(parent);tree.position.y=-1.56;
  const knots=[[-.08,0,0],[-.19,.52,.04],[-.11,1.01,.03],[.09,1.51,-.03],[.015,2.04,.02],[-.08,2.46,.02],[-.14,2.72,.04]];
  taperedBranch(tree,knots,[.27,.24,.167,.119,.086,.045,.009],bark,{segments:60,sides:18,rough:.14,seed:29});
  // Flared root collar and crooked limbs, not a straight cylinder/cone.
  const trunkPath=new THREE.CatmullRomCurve3(knots.map(v=>V(...v)),false,'centripetal');
  const leaves=organic(0x8aab61,.78,'leaf');leaves.side=THREE.DoubleSide;
  const geo=leafGeometry(.30,.10,.23);
  const branches=[];
  for(let i=0;i<12;i++){
    const t=.33+.58*i/11,a=i*2.399+.2,base=trunkPath.getPoint(t),branch=group(tree);branch.position.copy(base);
    const r= (1.18-.52*t)*(i<9?1.26:.96)+.13*rng(i+21);
    const dir=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
    const end=dir(a,r,.55+.38*rng(i+4));
    const rootR=.092*(1-.46*t);
    taperedBranch(branch,[[0,0,0],dir(a-.2,r*.34,.15),dir(a+.14,r*.68,end[1]*.67),end],[rootR,rootR*.71,rootR*.44,.013],bark,{segments:24,sides:10,seed:i});
    const clusters=[];
    for(let j=0;j<3;j++){
      const start=V(...end).multiplyScalar(.65+.13*j),aa=a+(j-1)*.68,r2=.28+.25*rng(i*13+j+2),end2=start.clone().add(V(Math.cos(aa)*r2,.22+.20*rng(i*13+j+8),Math.sin(aa)*r2));
      const mid=start.clone().lerp(end2,.45).add(V(0,.04,0));
      taperedBranch(branch,[start,mid,end2],[rootR*.40,rootR*.22,.004],bark,{segments:12,sides:8,seed:i*3+j});
      clusters.push(end2);
      if(j===1)clusters.push(end2.clone().add(V(-Math.sin(a)*.13,.15,Math.cos(a)*.13)));
    }
    foliageBatch(branch,clusters,i+71,leaves,geo);
    branches.push({branch,a});
  }
  // A small number of individually animated shed leaves; the crown itself
  // stays dense and fast through instancing.
  const shed=Array.from({length:15},(_,i)=>{const m=leafMesh(parent,leaves,.23,.085);return {m,i};});
  const N=115,p=new Float32Array(N*6),rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.BufferAttribute(p,3));
  const rain=new THREE.LineSegments(rg,new THREE.LineBasicMaterial({color:0xc0d5d5,transparent:true,opacity:.25,depthWrite:false}));rain.frustumCulled=false;parent.add(rain);
  return{tree,branches,shed,rain,rainPos:p,N,patch};
}
export function poseOlive(st,u,storm,opts={}){
  const w=FX.wind(u),s=cl(storm);
  st.tree.rotation.z=-(.075+.055*w)*s;
  st.tree.rotation.x=.032*FX.wind(u,.7)*s;
  st.branches.forEach(({branch,a},i)=>{
    const wind=FX.wind(u*.94,i*.47);
    branch.rotation.z=-(.06+.12*wind)*s+.012*Math.sin(u*1.7+i);
    branch.rotation.x=.065*Math.sin(u*2.1+i)*s;branch.rotation.y=.04*Math.cos(u*3.8+i)*s;
  });
  for(const {m,i} of st.shed){
    const t=((u*.56+rng(i,19))%1+1)%1,a=i*2.399;
    m.position.set(.48*Math.cos(a)+1.12*t+1.3*t*t,1.45-i*.035-2.1*t+.12*Math.sin(u*3+i),Math.sin(a)*.75+.38*Math.sin(t*6+i));
    m.rotation.set(u*2.3+i,u*3.1+i*.7,i+u*2.7);m.scale.setScalar(Math.max(.001,s*(.7+.3*rng(i))));
    m.visible=s>.035&&i<Math.ceil(s*st.shed.length);
  }
  for(let i=0;i<st.N;i++){
    const t=FX.rain(u,rng(i,31),1.9),x=(rng(i,33)-.5)*4.8+(1-t)*.52,y=-1.62+t*4.95,z=(rng(i,39)-.5)*3.9,len=.15+.15*rng(i,44);const j=i*6;
    st.rainPos.set([x,y,z,x-.04*s,y+len,z-.012],j);
  }
  st.rain.geometry.attributes.position.needsUpdate=true;st.rain.material.opacity=.36*s;st.rain.visible=s>.015&&opts.rain!==false;
}

// Irregular mountain ridgeline. Flat triangles give real rock planes without
// the identical pointed-cone silhouette of the old diorama.
export function mountain(parent,r=1,h=2,seed=1,color=0x756f5d){
  const ps=[],uv=[],idx=[],S=20,L=7;
  for(let i=0;i<=L;i++){
    const t=i/L,k=Math.max(.016,Math.pow(1-t,.79)),offset=Math.sin(t*2.1+seed)*.16*r*t;
    for(let j=0;j<=S;j++){const a=j/S*TAU,rad=r*k*(.82+.13*Math.sin(a*5+seed)+.12*Math.cos(a*9+seed*.8+i*.8));ps.push(Math.cos(a)*rad+offset,h*t-h/2+Math.sin(a*3+seed)*h*.045*Math.sin(t*Math.PI),Math.sin(a)*rad*.76);uv.push(j/S,t);if(i&&j){const a0=i*(S+1)+j,b0=a0-S-1;idx.push(b0-1,a0-1,b0,b0,a0-1,a0);}}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return put(parent,g,organic(color,.98,'stone'));
}

export function waxFlame(parent,scale=1){
  const f=group(parent),profile=[[.01,0],[.085,.055],[.12,.17],[.087,.29],[.042,.41],[.012,.49],[0,.51]].map(p=>new THREE.Vector2(...p));
  const outer=put(f,new THREE.LatheGeometry(profile,40),new THREE.MeshBasicMaterial({color:0xffb353,transparent:true,opacity:.93,depthWrite:false,toneMapped:false}),0,.02,0);
  const inner=put(f,new THREE.LatheGeometry(profile,32),new THREE.MeshBasicMaterial({color:0xfff3ba,toneMapped:false}),0,.005,.018);inner.scale.set(.53,.73,.53);
  f.scale.setScalar(scale);return f;
}
export function waxBody(parent,height,m=organic(0xdacead,.8,'wax')){
  const points=[[0,-height/2],[.35,-height/2],[.385,-height/2+.045],[.37,-height*.33],[.35,0],[.33,height/2-.075],[.35,height/2-.02],[.31,height/2],[.19,height/2-.045],[0,height/2-.05]].map(v=>new THREE.Vector2(...v));
  const g=new THREE.LatheGeometry(points,64),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),y=p.getY(i),v=1+.017*Math.sin(a*7+y*4)+.013*Math.sin(a*13-y*5);p.setXYZ(i,x*v,y,z*v);}g.computeVertexNormals();return put(parent,g,m,0,height/2,0);
}

// Continuous sculpted fingers and a curved palm. Deliberately stylized, so
// scenes work at thumbnail size without claiming anatomical realism.
export function sculptHand(parent,left=true,skin=organic(0xc9ab85,.77,'skin')){
  const G=group(parent),s=left?-1:1,p=sphere(G,.47,skin,0,-.015,0);p.scale.set(.68,.92,.33);
  const palmHeel=sphere(G,.23,skin,s*.145,-.18,.035);palmHeel.scale.set(.72,1.05,.65);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.147,len=[.46,.67,.72,.57][i],tilt=(i-1.5)*.036,rad=.077-(i===0?.005:0);
    const pts=[[x,.29,0],[x+tilt*.45,.38+len*.34,.035],[x+tilt,.34+len*.78,.11],[x+tilt,.29+len,.20]];
    taperedBranch(G,pts,[rad,rad*.93,rad*.78,rad*.61],skin,{segments:20,sides:12,rough:.015,seed:i});
    const tip=sphere(G,rad*.61,skin,...pts[3]);tip.scale.set(.95,1.05,1);
    // Fingernails are small, rounded and follow the finger instead of being
    // rectangular blocks; same understated monochrome sculptural treatment.
    const nail=sphere(G,rad*.51,organic(0xd6bea1,.66,'skin'),pts[3][0],pts[3][1]-.035,pts[3][2]-.036);nail.scale.set(.88,1.28,.25);
  }
  const thumb=[[s*.19,-.15,.035],[s*.31,-.035,.06],[s*.42,.13,.12],[s*.44,.24,.20]];
  taperedBranch(G,thumb,[.125,.10,.083,.057],skin,{segments:20,sides:12,rough:.025});sphere(G,.057,skin,...thumb[3]);
  const sleeve=box(G,.39,.46,.25,organic(0x303b35,.94,'cloth'),0,-.55,0,.09);
  const rim=box(G,.42,.08,.28,organic(0x493f33,.88,'cloth'),0,-.35,0,.035);return G;
}

// Curved hull, with narrow wood strakes following the same cross-section.
export function woodenHull(parent,{width=.68,length=1.35,depth=.43,seed=1}={}){
  const ps=[],uv=[],idx=[],S=24,L=42,wood=WOOD();
  const pt=(t,a,offset=0)=>{const f=Math.max(.025,Math.pow(Math.sin(t*Math.PI),.70)),w=width*f,raise=.13*Math.pow(2*t-1,4);
    return [Math.cos(a)*(w+offset),.16+raise-Math.sin(a)*(depth*f**.38+offset),length*(t*2-1)];};
  // Open at the gunwales, tapered at bow/stern; double sided interior.
  for(let i=0;i<=L;i++)for(let j=0;j<=S;j++){const t=i/L,a=j/S*Math.PI;ps.push(...pt(t,a));uv.push(j/S,t);if(i&&j){const v=i*(S+1)+j,r=v-S-1;idx.push(r-1,v-1,r,r,v-1,v);}}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();wood.side=THREE.DoubleSide;
  const hull=put(parent,geo,wood);
  for(let j=0;j<=7;j++){const a=j/7*Math.PI,pts=Array.from({length:34},(_,i)=>pt(i/33,a,.009));curveTube(parent,pts,j===0||j===7?.028:.011,organic(j===0||j===7?0x593720:0x473120,.83,'wood'),false,44);}
  // Floor slats follow the narrowing bow; the opening remains readable.
  for(let i=1;i<13;i++){const t=i/14,f=Math.pow(Math.sin(t*Math.PI),.7);box(parent,width*1.78*f,.055,length*.123,organic(i%3===0?0x886344:0x765035,.86,'wood'),0,.105,length*(2*t-1),.012);}
  return hull;
}

export function pageBlock(parent,w,d,h,x,y,material,s=1){
  const g=new THREE.BoxGeometry(w,h,d,22,1,12),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const u=(p.getX(i)/w)*s+.5,z=p.getZ(i),k=.075*Math.sin(u*Math.PI)+.055*Math.pow(cl(u),2);p.setY(i,p.getY(i)+k+.012*Math.cos(z*5));}
  g.computeVertexNormals();return put(parent,g,material,x,y,0);
}

// Rounded, fully volumetric relief from a 2D outline. Concentric front/back
// shells retain the outline while the centre gently swells into a 3D form.
export function inflatedRelief(parent,shape,depth,m,segmentCount=80){
  const pts=shape.getSpacedPoints(segmentCount).slice(0,-1),N=pts.length,L=9;
  let cx=0,cy=0,area=0;for(let i=0;i<N;i++){const a=pts[i],b=pts[(i+1)%N];cx+=a.x;cy+=a.y;area+=a.x*b.y-b.x*a.y;}cx/=N;cy/=N;
  const ps=[],uv=[],idx=[],width=Math.max(...pts.map(p=>p.x))-Math.min(...pts.map(p=>p.x)),height=Math.max(...pts.map(p=>p.y))-Math.min(...pts.map(p=>p.y));
  const tri=(a,b,c,flip)=>flip?idx.push(a,c,b):idx.push(a,b,c);
  for(const s of[1,-1]){
    const base=ps.length/3;ps.push(cx,cy,s*depth/2);uv.push(.5,.5);
    for(let r=1;r<=L;r++)for(let i=0;i<N;i++){
      const t=r/L,p=pts[i],x=lerp(cx,p.x,t),y=lerp(cy,p.y,t),z=s*depth*.5*(.10+.90*Math.sqrt(Math.max(0,1-t*t)));
      ps.push(x,y,z);uv.push(.5+(x-cx)/Math.max(.01,width),.5+(y-cy)/Math.max(.01,height));
      const flip=(area<0)!==(s<0),a=base+1+(r-1)*N+i,b=base+1+(r-1)*N+(i+1)%N;
      if(r===1)tri(base,a,b,flip);else{tri(a-N,a,b,flip);tri(a-N,b,b-N,flip);}
    }
  }
  const off=1+L*N,A=1+(L-1)*N,B=off+A;
  for(let i=0;i<N;i++){const j=(i+1)%N;tri(A+i,B+i,A+j,area<0);tri(A+j,B+i,B+j,area<0);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return put(parent,g,m);
}

let cloudMap;
export function cloudSprite(parent,x,y,z,scale=1,color=0xc1c4be,opacity=.55,seed=1){
  if(!cloudMap){
    const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d');
    for(let i=0;i<28;i++){
      const x=34+rng(i,7)*188,y=37+rng(i,9)*57,r=18+rng(i,12)*36,a=.11+.15*rng(i,13);
      const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,'+a+')');gr.addColorStop(.45,'rgba(255,255,255,'+a*.75+')');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r);
    }cloudMap=new THREE.CanvasTexture(c);cloudMap.colorSpace=THREE.SRGBColorSpace;cloudMap.userData.reelShared=true;
  }
  const m=new THREE.SpriteMaterial({map:cloudMap,color,transparent:true,opacity,depthWrite:false,toneMapped:false});
  const spr=new THREE.Sprite(m);spr.position.set(x,y,z);spr.scale.set(scale*2.3,scale*.92,1);parent.add(spr);return spr;
}
