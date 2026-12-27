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
