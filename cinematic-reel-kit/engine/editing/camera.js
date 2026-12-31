// Editorial camera is applied AFTER the authored prop animation. A reversible
// transform keeps seeking, render workers and shared prop state deterministic.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), ease=x=>{x=clamp(x);return x*x*(3-2*x)};
export const SHOTS=['wide','medium','detail','hero','overhead','locked','push','pull','arc','reveal','dolly_in','dolly_out','truck_left','truck_right','crane','parallax'];
export const LIGHTS=['natural','low_key','hope','soft','silhouette'];
export function selectShot(scene,t,map){
  let shot=scene.camera||'wide',start=scene._t,end=scene._e,focus=scene.focus;
  const moves=(scene.cameraMoves||[]).filter(x=>Number.isFinite(x.at)&&SHOTS.includes(x.to)).map(x=>({...x,t:map(x.at)})).sort((a,b)=>a.t-b.t);
  for(const m of moves){if(m.t<=t){shot=m.to;start=m.t;focus=m.focus??focus;}else{end=Math.min(end,m.t);break;}}
  return {shot,focus,p:ease((t-start)/Math.max(.2,end-start))};
}
export function directCamera(st,scene,t,map,THREE){
  if(!scene.camera&&!scene.cameraMoves&&!scene.lighting)return ()=>{};
  const c=st.c,oldPos=c.position.clone(),oldQuat=c.quaternion.clone(),oldFov=c.fov;
  const lights=[st.mainLight,st.rimLight].filter(Boolean).map(l=>[l,l.intensity,l.color.clone()]);
  const env=st.s.environmentIntensity;
  const {shot,focus,p}=selectShot(scene,t,map),dir=c.getWorldDirection(new THREE.Vector3());
  const d=Math.max(3,c.position.length()),target=st.focusTarget?st.focusTarget.clone():c.position.clone().addScaledVector(dir,d);
  if(shot==='detail'&&st.detailFocus)target.copy(st.detailFocus);
  if(Array.isArray(focus)&&focus.length===3&&focus.every(Number.isFinite))target.set(...focus.map(v=>clamp(v,-1.65,1.65)));
  const v=c.position.clone().sub(target);
  let z=1,y=0,arc=0,truck=0;
  switch(shot){
    case 'medium':z=.88;break;
    case 'detail':z=.67;break;
    case 'hero':z=.87;y=-.85;break;
    case 'overhead':z=.95;y=2.0;break;
    case 'dolly_in':case 'push':z=1-.16*p;break;
    case 'dolly_out':case 'pull':z=.84+.16*p;break;
    case 'arc':z=.93;arc=(p-.5)*.35;break;
    case 'reveal':z=.72+.25*p;arc=(1-p)*.22;break;
    case 'truck_left':truck=-(p-.5)*.92;z=.98;break;
    case 'truck_right':truck=(p-.5)*.92;z=.98;break;
    case 'crane':y=(p-.5)*1.45;z=.97;break;
    case 'parallax':arc=(p-.5)*.23;z=.96;truck=(p-.5)*.36;break;
    case 'locked':case 'wide':default:break;
  }
  if(z!==1||arc!==0||y!==0||truck!==0||focus||shot==='detail'&&st.detailFocus){
    v.multiplyScalar(z);v.applyAxisAngle(new THREE.Vector3(0,1,0),arc);v.y+=y;
    const right=new THREE.Vector3(1,0,0).applyQuaternion(c.quaternion);
    c.position.copy(target).add(v).addScaledVector(right,truck);c.lookAt(target);c.updateMatrixWorld(true);
  }
  const light=scene.lighting||'natural';
  for(const [l,intensity] of lights){
    const key=l===st.mainLight;
    if(light==='low_key'){l.intensity=intensity*(key?.62:.92);if(key)l.color.lerp(new THREE.Color(0xb5c6d2),.2);}
    if(light==='hope'){l.intensity=intensity*(1+.15*p);l.color.lerp(new THREE.Color(0xffd6a0),.25+.2*p);}
    if(light==='soft')l.intensity=intensity*.85;
    if(light==='silhouette')l.intensity=intensity*(key?.28:1.3);
  }
  if(light==='low_key'||light==='silhouette')st.s.environmentIntensity=env*(light==='silhouette'?.35:.69);
  return ()=>{c.position.copy(oldPos);c.quaternion.copy(oldQuat);c.fov=oldFov;c.updateProjectionMatrix();c.updateMatrixWorld(true);st.s.environmentIntensity=env;for(const[l,i,col]of lights){l.intensity=i;l.color.copy(col);}};
}
