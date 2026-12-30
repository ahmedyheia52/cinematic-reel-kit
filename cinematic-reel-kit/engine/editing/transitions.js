// V3 editorial transitions. All positions are output seconds, derived from
// source-time scene starts by the existing engine. No audio samples are moved.
export const TRANSITIONS=Object.freeze(['hard_cut','match_cut','soft_dissolve','dip_black','dip_color','light_reveal','foreground_wipe','zoom_blur','pass_through','soft_focus','slide_up','slide_left']);
const DEFAULT={hard_cut:0,match_cut:0,soft_dissolve:.48,dip_black:.44,dip_color:.42,light_reveal:.55,foreground_wipe:.43,zoom_blur:.32,pass_through:.50,soft_focus:.45,slide_up:.42,slide_left:.42};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
export function transitionSpec(scene,previous){
  if(!previous||!scene.transition)return null;
  const o=typeof scene.transition==='string'?{type:scene.transition}:scene.transition;
  const valid=TRANSITIONS.includes(o.type),type=valid?o.type:'hard_cut';
  const raw=o.duration===undefined?DEFAULT[type]:Number(o.duration);
  const dur=clamp(Number.isFinite(raw)?raw:DEFAULT[type],0,1.2);
  const split=clamp(Number.isFinite(o.before)?o.before:.36,.0,1);
  // Cap the window to each neighbouring scene so two transitions never intersect.
  const pre=Math.min(dur*split,Math.max(0,(previous._e-previous._t)*.44));
  const post=Math.min(dur*(1-split),Math.max(0,(scene._e-scene._t)*.44));
  return {type,pre:type==='hard_cut'||type==='match_cut'?0:pre,
    post:type==='hard_cut'||type==='match_cut'?0:post,valid,
    requested:raw, color:typeof o.color==='string'&&/^#[0-9a-f]{6}$/i.test(o.color)?o.color:'#101913', direction:o.direction==='right'?'right':'left'};
}
export function activeTransition(scenes,i,t){
  for(const k of [i,i+1]){
    if(k<=0||k>=scenes.length)continue;
    const s=scenes[k],d=s._transition;
    if(d&&d.pre+d.post>0&&t>=s._t-d.pre&&t<s._t+d.post)
      return {from:k-1,to:k,spec:d,p:smooth((t-s._t+d.pre)/(d.pre+d.post))};
  }
  return null;
}
// Canvas compositor operates on separate visual buffers. Caption/brand layer
// is intentionally drawn once after it, so Arabic doesn't smear or double.
export function composite(g,a,b,w,h,p,spec,light='#d7b46b'){
  const type=spec.type;g.save();g.globalAlpha=1;g.filter='none';
  const draw=(c,alpha=1,z=1,blur=0,x=0,y=0)=>{g.globalAlpha=clamp(alpha);g.filter=blur>.15?'blur('+blur+'px)':'none';g.drawImage(c,(w-w*z)/2+x,(h-h*z)/2+y,w*z,h*z);g.filter='none';g.globalAlpha=1;};
  if(p<=0){draw(a);g.restore();return;}
  if(p>=1){draw(b);g.restore();return;}
  switch(type){
    case 'dip_black':case 'dip_color':{
      g.fillStyle=type==='dip_black'?'#050706':spec.color;g.fillRect(0,0,w,h);
      if(p<.5)draw(a,1-p*2);else draw(b,(p-.5)*2);break;}
    case 'light_reveal':{
      draw(a);draw(b,p);
      const cx=w*(.1+.8*p),r=g.createRadialGradient(cx,h*.45,0,cx,h*.45,w*1.1);
      r.addColorStop(0,light);r.addColorStop(1,'rgba(0,0,0,0)');g.globalCompositeOperation='screen';
      g.globalAlpha=.32*Math.sin(p*Math.PI);g.fillStyle=r;g.fillRect(0,0,w,h);break;}
    case 'foreground_wipe':{
      draw(a);const right=spec.direction==='right',edge=right?w*(1-p):w*p,feather=w*.17;
      g.save();g.beginPath();g.rect(right?Math.max(0,edge-feather):0,0,right?w-Math.max(0,edge-feather):Math.min(w,edge+feather),h);g.clip();draw(b);g.restore();
      const r=g.createLinearGradient(edge-feather,0,edge+feather,0);r.addColorStop(0,'rgba(5,8,6,0)');r.addColorStop(.5,'rgba(5,8,6,.96)');r.addColorStop(1,'rgba(5,8,6,0)');g.fillStyle=r;g.fillRect(edge-feather,0,feather*2,h);break;}
    case 'zoom_blur':case 'pass_through':{
      const strength=type==='pass_through'?.40:.16,blur=Math.sin(p*Math.PI)*(type==='pass_through'?10:18);
      draw(a,1,1+strength*p,blur);draw(b,smooth((p-.15)/.7),1+strength*(1-p)*.65,blur*.7);break;}
    case 'soft_focus':draw(a,1,1,16*p);draw(b,p,1,16*(1-p));break;
    case 'slide_up':draw(a,1,1,0,0,-p*h);draw(b,1,1,0,0,(1-p)*h);break;
    case 'slide_left':draw(a,1,1,0,p*w,0);draw(b,1,1,0,(p-1)*w,0);break;
    default:draw(a);draw(b,p);
  }
  g.restore();
}
