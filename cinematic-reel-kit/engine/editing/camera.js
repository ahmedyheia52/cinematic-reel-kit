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
