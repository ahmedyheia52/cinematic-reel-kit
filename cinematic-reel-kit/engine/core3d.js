// Shared 3D helpers for props. All props render into one 1080x1240 transparent canvas.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export {THREE};
export const GW=1080,GH=1240;
export const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
export const out3=x=>1-Math.pow(1-cl(x),3),out5=x=>1-Math.pow(1-cl(x),5),io=x=>{x=cl(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2};
export const back=x=>{x=cl(x);const c=1.9;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
export const R=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
R.setSize(GW,GH,false);R.setPixelRatio(1);R.toneMapping=THREE.NoToneMapping;
const env=new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(),.03).texture;
export const V=(...a)=>new THREE.Vector3(...a);
export const mat=(c,m=.1,r=.3,x={})=>new THREE.MeshPhysicalMaterial({color:c,metalness:m,roughness:r,clearcoat:m<.5?.7:0,clearcoatRoughness:.2,...x});
export const mesh=(g,m,p)=>{const q=new THREE.Mesh(g,m);if(p)q.position.set(...p);return q};
export const rb=(w,h,d,r=.08)=>new RoundedBoxGeometry(w,h,d,4,Math.min(r,d/2.01));
export function stage(fov=30,z=10,envI=.9){const s=new THREE.Scene();s.environment=env;s.environmentIntensity=envI;const c=new THREE.PerspectiveCamera(fov,GW/GH,.1,100);c.position.z=z;
 const k=new THREE.DirectionalLight(0xffffff,1.7);k.position.set(4,6,6);s.add(k);const r=new THREE.DirectionalLight(0xffe6c0,1.5);r.position.set(-6,2,-3);s.add(r);return{s,c}}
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
export const STONE=()=>new THREE.MeshStandardMaterial({color:0x6b6f6c,roughness:.92,envMapIntensity:.7,flatShading:true});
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
export const sphere=(parent,r,m,x=0,y=0,z=0)=>put(parent,new THREE.SphereGeometry(r,32,24),m,x,y,z);
export const box=(parent,w,h,d,m,x=0,y=0,z=0,r=.05)=>put(parent,rb(w,h,d,r),m,x,y,z);
export const cyl=(parent,rt,rb_,h,m,x=0,y=0,z=0,n=48)=>put(parent,new THREE.CylinderGeometry(rt,rb_,h,n),m,x,y,z);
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
export const torus=(parent,r,t,m,x=0,y=0,z=0,arc=TAU)=>put(parent,new THREE.TorusGeometry(r,t,16,64,arc),m,x,y,z);
export function sculpt(parent,shape,depth,m,x=0,y=0,z=0,bevel=.035){
  const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:32});
  g.translate(0,0,-depth/2);return put(parent,g,m,x,y,z);
}
export const organic=(color,roughness=.8)=>mat(color,0,roughness,{clearcoat:.05,envMapIntensity:.55});
export const WOOD=()=>organic(0x6a3b22,.73);
export const EARTH=()=>organic(0x78503a,.94);
export const LEAF=()=>organic(0x718248,.67);
export const WATER=()=>mat(0x507d87,.18,.2,{transparent:true,opacity:.83,clearcoat:1,side:THREE.DoubleSide});
export const lightMat=(color=PAL.light)=>new THREE.MeshBasicMaterial({color,transparent:true,opacity:1,depthWrite:false});
export function storyStage({fov=36,distance=10,height=2.1,yaw=.16,target=.05,ambient=.70}={}){
  const st=stage(fov,distance,ambient);st.G=group(st.s);st.view={distance,height,yaw,target};
  const fill=new THREE.HemisphereLight(0xffedcd,0x48413a,.53);st.s.add(fill);
  st.key=new THREE.PointLight(PAL.light,0,9,2);st.key.position.set(-1.2,2.8,3.2);st.s.add(st.key);
  cameraPose(st,0);return st;
}
export function cameraPose(st,u,{yaw=st.view.yaw+Math.sin(u*.46)*.13,distance=st.view.distance,height=st.view.height,target=st.view.target,x=0,z=0}={}){
  st.c.position.set(x+Math.sin(yaw)*distance,height,z+Math.cos(yaw)*distance);
  st.c.lookAt(x,target,z);
}
export function pedestal(parent,r=2.15,y=-1.65,h=.27,m=EARTH()){
  return cyl(parent,r,r*.92,h,m,0,y-h/2,0,64);
}
export function leafMesh(parent,m=LEAF(),length=.65,width=.22){
  const s=new THREE.Shape();s.moveTo(0,0);s.quadraticCurveTo(-width,length*.4,0,length);s.quadraticCurveTo(width,length*.4,0,0);
  return sculpt(parent,s,.025,m,0,0,0,.012);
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
  return put(parent,g,m);
}
export function animateWave(o,u,amp=.12,frequency=3){
  const p=o.geometry.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,amp*(Math.sin(x*3+z*2-u*frequency)+.45*Math.cos(z*4-x*1.1+u*frequency*.8)));}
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
