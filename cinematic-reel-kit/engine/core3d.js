// Shared 3D helpers for props. All props render into one 1080x1240 transparent canvas.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export {THREE};
export const GW=1080,GH=1240;
export const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
export const out3=x=>1-Math.pow(1-cl(x),3),out5=x=>1-Math.pow(1-cl(x),5),io=x=>{x=cl(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2};
export const back=x=>{x=cl(x);const c=1.9;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
// Lazily create SwiftShader and its costly environment map only for 3D scenes.
let renderer,env;
export const QUALITY={mode:'cinematic',shadows:true,texture:true,rich:false};
function applyQuality(r){
  r.outputColorSpace=THREE.SRGBColorSpace;
  r.toneMapping=QUALITY.mode==='classic'?THREE.NoToneMapping:THREE.ACESFilmicToneMapping;
  r.toneMappingExposure=QUALITY.mode==='classic'?1:1.08;
  r.shadowMap.enabled=QUALITY.shadows;r.shadowMap.type=THREE.PCFSoftShadowMap;
}
function getRenderer(){
  if(!renderer){renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(GW,GH,false);renderer.setPixelRatio(1);applyQuality(renderer);}
  return renderer;
}
export const R=new Proxy({}, {get(_,key){const r=getRenderer(),v=r[key];return typeof v==='function'?v.bind(r):v;},set(_,key,value){getRenderer()[key]=value;return true;}});
export function configure3D(mode='cinematic',style='classic_props'){
  if(!['cinematic','draft','classic'].includes(mode))throw new Error('Unknown 3D quality: '+mode);
  Object.assign(QUALITY,{mode,shadows:mode==='cinematic',texture:mode!=='classic',rich:style==='cinematic_world'&&mode!=='classic'});
  if(renderer)applyQuality(renderer);
}
function environment(){
  if(!env){const pmrem=new THREE.PMREMGenerator(getRenderer()),roomEnv=new RoomEnvironment();
    env=pmrem.fromScene(roomEnv,.03).texture;pmrem.dispose();roomEnv.dispose?.();}
  return env;
}
export const V=(...a)=>new THREE.Vector3(...a);
export const mat=(c,m=.1,r=.3,x={})=>new THREE.MeshPhysicalMaterial({color:c,metalness:m,roughness:r,clearcoat:m<.5?.7:0,clearcoatRoughness:.2,...x});
export const mesh=(g,m,p)=>{const q=new THREE.Mesh(g,m);if(p)q.position.set(...p);return q};
export const rb=(w,h,d,r=.08)=>new RoundedBoxGeometry(w,h,d,QUALITY.mode==='draft'?2:4,Math.min(r,d/2.01));
export function stage(fov=30,z=10,envI=.9){
  const s=new THREE.Scene(),legacy=QUALITY.mode==='classic';s.environment=environment();s.environmentIntensity=legacy?envI:envI*.63;
  const c=new THREE.PerspectiveCamera(fov,GW/GH,.1,100);c.position.z=z;
  const k=new THREE.DirectionalLight(legacy?0xffffff:0xffe2b7,legacy?1.7:2.8);
  k.position.set(legacy?4:-3.8,5.5,5.2);s.add(k,k.target);
  const r=new THREE.DirectionalLight(legacy?0xffe6c0:0xc6e1f0,legacy?1.5:1.5);r.position.set(5,2.8,-4.5);s.add(r);
  if(!legacy){
    const soft=new THREE.HemisphereLight(0xe0eadf,0x57402b,.56);s.add(soft);
    if(QUALITY.shadows){k.castShadow=true;k.shadow.mapSize.set(1024,1024);Object.assign(k.shadow.camera,{left:-5.6,right:5.6,top:5.6,bottom:-5.6,near:.5,far:22});k.shadow.camera.updateProjectionMatrix();k.shadow.bias=-.00035;k.shadow.normalBias=.025;k.shadow.radius=2;}
  }
  return{s,c,mainLight:k,rimLight:r}
}
// Mark opaque geometry for real light/shadow reception. Transparent water/glass
// receives light but does not create solid shadow silhouettes.
export function prepareScene(st){
  st.s.traverse(m=>{if(!m.isMesh)return;const mats=[].concat(m.material||[]);m.castShadow=QUALITY.shadows&&mats.some(a=>!a.transparent&&!a.isMeshBasicMaterial);m.receiveShadow=QUALITY.shadows&&mats.some(a=>!a.isMeshBasicMaterial);for(const a of mats)if(a.isMeshBasicMaterial&&a.map)a.toneMapped=false;});
  return st;
}
export const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
export const tex=(w,h)=>{const c=mk(w,h),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return{c,g:c.getContext('2d'),t}};
export const RR=(g,x,y,w,h,r,c)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()};
export const T=(g,s,x,y,z,k,c,al='center',dir='rtl')=>{g.direction=dir;g.textAlign=al;g.font=`${k} ${z}px Cairo`;g.fillStyle=c;g.fillText(s,x,y)};
// Palette-aware materials, filled by engine.js
export const PAL={accent:'#A8431F',light:'#FF9A57',cream:'#F3EDDF',ink:'#0B0A08'};
export const ACC=(x={})=>mat(PAL.accent,0,.42,{envMapIntensity:.6,clearcoat:.3,...x});
export const GLOW=(e=.6)=>mat(PAL.light,0,.3,{emissive:PAL.light,emissiveIntensity:e*.6});
export const INK=()=>mat(0x0c0b09,.1,.22,{envMapIntensity:.8});
export const CHROME=()=>mat(0xd8d8d8,1,.16);
export const CREAM=()=>mat(0xc9c0ab,0,.6,{envMapIntensity:.55,clearcoat:.2});
export const GOLD=()=>mat(0xd99a3a,1,.24,{envMapIntensity:1.1});
export const STONE=()=>QUALITY.texture?organic(0x7a7770,.93,'stone'):new THREE.MeshStandardMaterial({color:0x6b6f6c,roughness:.92,envMapIntensity:.7,flatShading:true});
export function rock(r,seed=1,d=2){const g=new THREE.IcosahedronGeometry(r,d),p=g.attributes.position,v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const n=v.clone().normalize();const k=1+.16*Math.sin(n.x*3.1*seed+1)+.13*Math.sin(n.y*4.3+seed)+.11*Math.sin(n.z*5.7*seed);v.multiplyScalar(k);p.setXYZ(i,v.x,v.y*.86,v.z)}g.computeVertexNormals();return g}

// ==========================================================================
// SYMBOLIC STORYTELLING EXTENSION — additive API; original exports unchanged.
// Time is in seconds, and cue offsets are signed seconds relative to each cue.
// All effects are seekable: calling draw(t) repeatedly produces the same pose.
// ==========================================================================
export const TAU=Math.PI*2;
export const smooth=x=>{x=cl(x);return x*x*(3-2*x)};
export const rng=(i,seed=1)=>{const x=Math.sin(i*127.1+seed*311.7)*43758.5453;return x-Math.floor(x)};
export const cue=(q,u,i=0,at=1)=>Number.isFinite(q?.[i])?q[i]:u-at;
export const phase=(q,u,i=0,at=1,duration=1)=>cl(cue(q,u,i,at)/Math.max(.001,duration));
export const safeScale=x=>Math.max(.001,x);
export const group=(parent,...children)=>{const g=new THREE.Group();children.forEach(x=>g.add(x));parent?.add(g);return g};
export const put=(parent,g,m,x=0,y=0,z=0)=>{const a=mesh(g,m,[x,y,z]);parent?.add(a);return a};
export const sphere=(parent,r,m,x=0,y=0,z=0)=>put(parent,new THREE.SphereGeometry(r,QUALITY.mode==='draft'?16:32,QUALITY.mode==='draft'?12:24),m,x,y,z);
export const box=(parent,w,h,d,m,x=0,y=0,z=0,r=.05)=>put(parent,rb(w,h,d,r),m,x,y,z);
export const cyl=(parent,rt,rb_,h,m,x=0,y=0,z=0,n=48)=>put(parent,new THREE.CylinderGeometry(rt,rb_,h,QUALITY.mode==='draft'?Math.max(8,Math.ceil(n/2)):n),m,x,y,z);
export function link(parent,a,b,r,m,rt=r){
  a=a.isVector3?a:V(...a);b=b.isVector3?b:V(...b);
  const d=b.clone().sub(a),p=a.clone().add(b).multiplyScalar(.5);
  const l=put(parent,new THREE.CylinderGeometry(rt,r,Math.max(.001,d.length()),12),m,...p.toArray());
  l.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return l;
}
export function curveTube(parent,points,r,m,closed=false,segments=64){
  const path=new THREE.CatmullRomCurve3(points.map(p=>p.isVector3?p:V(...p)),closed);
  const o=put(parent,new THREE.TubeGeometry(path,segments,r,10,closed),m);
  return o;
}
export const torus=(parent,r,t,m,x=0,y=0,z=0,arc=TAU)=>put(parent,new THREE.TorusGeometry(r,t,QUALITY.mode==='draft'?8:16,QUALITY.mode==='draft'?32:64,arc),m,x,y,z);
export function sculpt(parent,shape,depth,m,x=0,y=0,z=0,bevel=.035){
  const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:32});
  g.translate(0,0,-depth/2);return put(parent,g,m,x,y,z);
}
export const organic=(color,roughness=.8,kind='stone')=>{
  const maps=QUALITY.texture?surfaceMaps(kind):{};
  return mat(color,0,roughness,{clearcoat:0,envMapIntensity:.50,...maps});
};
export const WOOD=()=>organic(0x825031,.81,'wood');
export const BARK=()=>organic(0x765139,.92,'bark');
export const EARTH=()=>organic(0x8a6548,.98,'earth');
export const LEAF=()=>organic(0x7a8b4a,.76,'leaf');
export const WATER=()=>mat(0x4f8c94,.10,.24,{transparent:true,opacity:.87,clearcoat:.55,side:THREE.DoubleSide,...(QUALITY.texture?surfaceMaps('water'):{}),envMapIntensity:1.1});
export const lightMat=(color=PAL.light)=>new THREE.MeshBasicMaterial({color,transparent:true,opacity:1,depthWrite:false,toneMapped:false});
export function storyStage({fov=36,distance=10,height=2.1,yaw=.16,target=.05,ambient=.70}={}){
  const st=stage(fov,distance,ambient);st.G=group(st.s);st.view={distance,height,yaw,target};
  const fill=new THREE.HemisphereLight(0xffedcd,0x48413a,QUALITY.mode==='classic'?.53:.15);st.s.add(fill);
  st.key=new THREE.PointLight(PAL.light,0,9,2);st.key.position.set(-1.2,2.8,3.2);st.s.add(st.key);
  cameraPose(st,0);return st;
}
export function cameraPose(st,u,{yaw=st.view.yaw+Math.sin(u*.46)*.13,distance=st.view.distance,height=st.view.height,target=st.view.target,x=0,z=0}={}){
  st.c.position.set(x+Math.sin(yaw)*distance,height,z+Math.cos(yaw)*distance);
  st.c.lookAt(x,target,z);
}
export function pedestal(parent,r=2.15,y=-1.65,h=.27,m=EARTH()){
  return QUALITY.mode==='classic'?cyl(parent,r,r*.92,h,m,0,y-h/2,0,64):terrainPatch(parent,r,y,h,m);
}
export function leafMesh(parent,m=LEAF(),length=.65,width=.22){
  if(QUALITY.mode==='classic'){const s=new THREE.Shape();s.moveTo(0,0);s.quadraticCurveTo(-width,length*.4,0,length);s.quadraticCurveTo(width,length*.4,0,0);return sculpt(parent,s,.025,m,0,0,0,.012);}
  m.side=THREE.DoubleSide;return put(parent,leafGeometry(length,width),m);
}
export function particles(parent,count=44,color=PAL.light,size=.045,seed=1){
  const g=new THREE.BufferGeometry(),a=new Float32Array(count*3);
  g.setAttribute('position',new THREE.BufferAttribute(a,3));
  const m=new THREE.PointsMaterial({color,size,transparent:true,opacity:.85,depthWrite:false,sizeAttenuation:true});
  const p=new THREE.Points(g,m);p.frustumCulled=false;parent.add(p);
  return {p,a,count,seed};
}
export function setParticles(st,fn,opacity=.85){
  for(let i=0;i<st.count;i++){const v=fn(i,rng(i,st.seed),rng(i+83,st.seed),rng(i+169,st.seed));st.a.set(v,i*3);}
  st.p.geometry.attributes.position.needsUpdate=true;
  st.p.material.opacity=cl(opacity);
  st.p.visible=opacity>.001;
}
export function waveSurface(parent,width=4,depth=3,m=WATER(),rows=42){
  const g=new THREE.PlaneGeometry(width,depth,rows,rows).rotateX(-Math.PI/2);
  if(QUALITY.mode!=='classic'){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setXYZ(i,x*Math.sqrt(1-.25*(z/(depth/2))**2),0,z*Math.sqrt(1-.25*(x/(width/2))**2));}g.computeVertexNormals();}
  return put(parent,g,m);
}
export function animateWave(o,u,amp=.12,frequency=3){
  const p=o.geometry.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,amp*(Math.sin(x*3+z*2-u*frequency)+.45*Math.cos(z*4-x*1.1+u*frequency*.8)+.12*Math.sin(x*13+z*11-u*frequency*1.7)));}
  p.needsUpdate=true;o.geometry.computeVertexNormals();
}
export function lightRings(parent,n=3,color=PAL.light){
  return Array.from({length:n},()=>{const m=torus(parent,1,.018,lightMat(color));m.rotation.x=-Math.PI/2;return m;});
}
export function spreadRings(rings,u,y=-1.4,period=1.7){
  rings.forEach((m,i)=>{const t=((u/period+i/rings.length)%1+1)%1;m.position.y=y;m.scale.setScalar(.15+2.1*t);m.material.opacity=(1-t)*.65;});
}
// Named reusable motion and camera effects. Return normalized curves, not state.
export const FX=Object.freeze({
  grow:smooth,bloom:back,crack:out3,assemble:out5,disassemble:out3,heal:io,flow:smooth,
  wave:(u,speed=3,amp=1)=>Math.sin(u*speed)*amp,
  wind:(u,i=0)=>Math.sin(u*2.4+i*.5)*.65+Math.sin(u*5.1+i)*.35,
  rain:(u,i=0,speed=1.3)=>1-((u*speed+i*.137)%1+1)%1,
  burn:(u)=>.9+.06*Math.sin(u*17)+.035*Math.sin(u*29),
  fadeLight:smooth,reveal:out5,emerge:back,transform:io,
  sink:(t)=>cl(t)**2,float:(u,amp=.08)=>Math.sin(u*2.1)*amp,
  fall:t=>cl(t)**2,return:io,
  orbit:(u,r=1)=>[Math.cos(u)*r,Math.sin(u)*r],
  pulse:(u)=>1+.045*Math.sin(u*4),
  cameraPush:(st,u,k=.12)=>cameraPose(st,u,{distance:st.view.distance*(1-k*smooth(u/4))}),
  cameraPull:(st,u,k=.12)=>cameraPose(st,u,{distance:st.view.distance*(1+k*smooth(u/4))}),
  cameraOrbit:(st,u,a=.45)=>cameraPose(st,u,{yaw:st.view.yaw+a*Math.sin(u*.4)}),
  shake:(u,amp=.05)=>Math.exp(-Math.max(0,u)*4)*Math.sin(u*40)*amp,
  dust:(u,i)=>[Math.cos(i*2.399)*u,Math.max(0,u*1.8-u*u),Math.sin(i*2.399)*u],
  ripple:(u)=>Math.sin(u*8)*Math.exp(-Math.max(0,u)*2.5)
});

// ==========================================================================
// CINEMATIC V2: procedural natural materials and continuous organic geometry.
// Textures are deterministic, generated locally, and shared between scenes.
// No downloads, model files or additional renderer dependencies.
// ==========================================================================
const surfaceCache=new Map();
function hash2(x,y,seed=11){let n=Math.imul(x+seed,374761393)+Math.imul(y+seed*17,668265263)|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function valueNoise(x,y,periodX,periodY,seed=11){
  const ix=Math.floor(x),iy=Math.floor(y),a=smooth(x-ix),b=smooth(y-iy);
  const h=(i,j)=>hash2((i%periodX+periodX)%periodX,(j%periodY+periodY)%periodY,seed);
  return lerp(lerp(h(ix,iy),h(ix+1,iy),a),lerp(h(ix,iy+1),h(ix+1,iy+1),a),b);
}
export function surfaceMaps(kind='stone'){
  const key=kind+(QUALITY.rich?'_v4_'+QUALITY.mode:'_v3_'+QUALITY.mode);
  if(surfaceCache.has(key))return surfaceCache.get(key);
  const N=QUALITY.mode==='draft'?128:QUALITY.rich&&QUALITY.mode==='cinematic'?512:256,c=mk(N,N),h=mk(N,N),cg=c.getContext('2d'),hg=h.getContext('2d'),ci=cg.createImageData(N,N),hi=hg.createImageData(N,N);
  const rc=QUALITY.rich?mk(N,N):null,rg=rc?.getContext('2d'),ri=rg?.createImageData(N,N);
  const scales={stone:.10,earth:.14,wood:.07,bark:.15,leaf:.032,paper:.013,cloth:.035,leather:.065,metal:.026,wax:.015,skin:.014,water:.035};
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const u=x/N,v=y/N,n=(px,py,sd)=>valueNoise(u*px,v*py,px,py,sd);
    const broad=n(6,6,1),fine=n(42,42,2),grain=hash2(x,y,9),mid=n(16,16,3);let a=.5,shade=.85;
    if(kind==='wood'||kind==='bark'){
      const wav=Math.sin(TAU*(u*(kind==='bark'?15:11)+.40*n(5,3,7)+.17*Math.sin(v*TAU*2))),ridges=Math.pow(.5+.5*wav,kind==='bark'?4:1.4);
      a=.30+.43*ridges+.17*n(42,5,3)+.10*grain;shade=.67+.27*a+.10*broad;
    }else if(kind==='leaf'){
      const vein=Math.exp(-Math.abs(u-.5)*55),v2=Math.pow(Math.max(0,Math.cos(TAU*(v*12+Math.abs(u-.5)*3))),12);
      a=.36+.29*vein+.15*v2+.14*fine;shade=.79+.13*broad+.12*vein+.08*v2;
    }else if(kind==='cloth'||kind==='paper'){
      const weave=kind==='cloth'?.5+.25*Math.cos(u*TAU*72)+.25*Math.cos(v*TAU*72):grain;
      a=.35+.5*weave;shade=.85+.12*weave+.06*broad;
    }else if(kind==='water'){
      a=.46+.21*Math.sin(TAU*(u*9+v*7+.45*n(4,4,4)))+.18*n(24,24,2);shade=.995-.035*fine;
    }else{
      a=.32*broad+.31*mid+.24*fine+.13*grain;
      if(kind==='earth')a=.2*broad+.24*mid+.36*fine+.20*grain;
      shade=(kind==='wax'||kind==='skin'||kind==='metal'? .90:.70)+.25*a+.06*broad;
    }
    if(QUALITY.rich){
      const micro=n(96,96,23),variation=.5+.5*Math.sin(TAU*(u*2.3+v*3.1+.21*mid));
      if(kind==='stone'||kind==='earth'){a=cl(a+.12*(micro-.5));shade*=.86+.18*variation+.07*mid;}
      if(kind==='bark'||kind==='wood'){a=cl(a+.10*(micro-.5));shade*=.82+.20*broad+.05*micro;}
      if(kind==='leaf')shade*=.91+.09*micro;
    }
    const i=(y*N+x)*4,L=Math.round(cl(shade)*255),H=Math.round(cl(a)*255);
    ci.data.set([L,L,L,255],i);hi.data.set([H,H,H,255],i);
    if(ri){const Rv=Math.round(cl(.83+.15*broad+.05*fine)*255);ri.data.set([Rv,Rv,Rv,255],i);}

  }
  cg.putImageData(ci,0,0);hg.putImageData(hi,0,0);
  const cm=new THREE.CanvasTexture(c),bm=new THREE.CanvasTexture(h);
  cm.colorSpace=THREE.SRGBColorSpace;bm.colorSpace=THREE.NoColorSpace;
  for(const t of[cm,bm]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(4,R.capabilities.getMaxAnisotropy());t.userData.reelShared=true;}
  const result={map:cm,bumpMap:bm,bumpScale:scales[kind]??.06};
  if(ri){rg.putImageData(ri,0,0);const rm=new THREE.CanvasTexture(rc);rm.colorSpace=THREE.NoColorSpace;rm.wrapS=rm.wrapT=THREE.RepeatWrapping;rm.anisotropy=cm.anisotropy;rm.userData.reelShared=true;result.roughnessMap=rm;}
  surfaceCache.set(key,result);return result;
}
export function taperedGeometry(points,radii,{segments=32,sides=12,rough=.075,seed=1}={}){
  const path=new THREE.CatmullRomCurve3(points.map(v=>v.isVector3?v:V(...v)),false,'centripetal');
  const fr=path.computeFrenetFrames(segments,false),positions=[],uv=[],idx=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments,p=path.getPointAt(t),v=t*(radii.length-1),a=Math.floor(v),r=lerp(radii[a],radii[Math.min(a+1,radii.length-1)],v-a);
    for(let j=0;j<=sides;j++){const th=j/sides*TAU,k=r*(1+rough*(Math.sin(th*5+t*8+seed)+.5*Math.cos(th*9-t*11+seed))),q=p.clone().addScaledVector(fr.normals[i],Math.cos(th)*k).addScaledVector(fr.binormals[i],Math.sin(th)*k);positions.push(q.x,q.y,q.z);uv.push(j/sides,t);if(i&&j){const x=i*(sides+1)+j,y=x-(sides+1);idx.push(y-1,y,x-1,y,x,x-1);}}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export const taperedBranch=(parent,points,radii,m=BARK(),o={})=>put(parent,taperedGeometry(points,radii,o),m);
export function leafGeometry(length=.65,width=.22,bend=.13){
  const ps=[],uv=[],idx=[],L=12,C=6;
  for(let i=0;i<=L;i++){
    const t=i/L,w=Math.max(.001,Math.pow(Math.sin(t*Math.PI),.87)*width*.74);
    for(let j=0;j<=C;j++){const a=j/C*2-1,x=a*w,y=t*length,z=length*(bend*t*t+.07*Math.sin(t*Math.PI)*(1-Math.abs(a)))-Math.abs(a)*w*.21;ps.push(x,y,z);uv.push(j/C,t);if(i&&j){const v=i*(C+1)+j,r=v-(C+1);idx.push(r-1,r,v-1,r,v,v-1);}}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function terrainPatch(parent,r=2.1,y=-1.56,h=.25,m=EARTH(),seed=3){
  const ps=[0,0,0],uv=[.5,.5],colors=[.96,.94,.90],idx=[],S=64,L=9;
  const color=(a)=>{colors.push(a,a*.98,a*.94);};
  for(let i=1;i<=L+2;i++){
    const top=i<=L,t=top?i/L:i===L+1?1.01:.84;
    for(let j=0;j<S;j++){const a=j*TAU/S,edge=1+.045*Math.sin(a*5+seed)+.038*Math.cos(a*9+seed*.7)+.022*Math.sin(a*17);
      const x=Math.cos(a)*r*t*edge,z=Math.sin(a)*r*t*edge*.92;
      const hy=top?(.012*Math.sin(x*8+z*6)+.011*Math.cos(x*5-z*9))*(1-t*.5)-.055*t**8:i===L+1?-h*.50:-h;
      ps.push(x,hy,z);uv.push(x/(r*2)+.5,z/(r*2)+.5);color(.79+.18*rng(i*S+j,seed)+(top?.02:0));
      if(i===1)idx.push(0,1+(j+1)%S,1+j);
      else{const a0=1+(i-2)*S+j,a1=1+(i-2)*S+(j+1)%S,b0=1+(i-1)*S+j,b1=1+(i-1)*S+(j+1)%S;idx.push(a0,a1,b0,a1,b1,b0);}
    }
  }
  const bottom=ps.length/3;ps.push(0,-h,0);uv.push(.5,.5);color(.68);
  for(let j=0;j<S;j++){const a=1+(L+1)*S+j,b=1+(L+1)*S+(j+1)%S;idx.push(bottom,a,b);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  const mat=m.clone();mat.vertexColors=true;return put(parent,g,mat,0,y,0);
}
// Small, asymmetrical stone chips around a root/ground patch. The user sees
// actual shadowed surface detail rather than the silhouette of a flat disk.
export function debris(parent,r=1.9,n=32,y=-1.56,seed=21){
  const geo=rock(1,seed,1),m=organic(0x796956,.97,'earth'),o=new THREE.InstancedMesh(geo,m,n);
  const d=new THREE.Object3D();
  for(let i=0;i<n;i++){const a=rng(i,seed)*TAU,t=.38+.57*rng(i+31,seed),s=.035+.095*rng(i+61,seed);d.position.set(Math.cos(a)*r*t,y-.006,Math.sin(a)*r*t*.88);d.scale.set(s,s*(.4+.5*rng(i+41)),s*(.7+.6*rng(i+80)));d.rotation.set(rng(i+8)*2,a,0);d.updateMatrix();o.setMatrixAt(i,d.matrix);o.setColorAt(i,new THREE.Color().setScalar(.65+.4*rng(i+33)));}
  o.instanceMatrix.needsUpdate=true;o.computeBoundingBox();parent.add(o);return o;
}
