// Raster size is independent of the authored 1080x1920 coordinate system.
export const PROFILES=Object.freeze({
  final:Object.freeze({width:1080,height:1920,scale:1,jpeg:.94}),
  review:Object.freeze({width:720,height:1280,scale:2/3,jpeg:.92}),
  draft:Object.freeze({width:540,height:960,scale:.5,jpeg:.90}),
  instant:Object.freeze({width:270,height:480,scale:.25,jpeg:.87})
});
export function renderProfile(query){
  const p=new URLSearchParams(query),name=p.get('profile')||(p.get('draft')==='1'?'draft':'final');
  if(!Object.hasOwn(PROFILES,name))throw new Error('Unknown render profile: '+name);
  return {...PROFILES[name],name};
}
export function rasterSize(w,h,p){return [Math.max(1,Math.round(w*p.scale)),Math.max(1,Math.round(h*p.scale))];}
export function surface(c,w,h,p,options){
  [c.width,c.height]=rasterSize(w,h,p);
  const g=c.getContext('2d',options);g.setTransform(c.width/w,0,0,c.height/h,0,0);
  return g;
}
