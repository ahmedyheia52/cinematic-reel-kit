// V6 deterministic visual layers. Every draw depends on film time, not prior
// frames. Caption/credit layers are drawn LAST by the film engine.
export const OVERLAYS=['dust','mist','light_leak','grain','rays'];
export const LAYOUTS=['speaker_card','speaker_cutout'];
export const SPEAKER_SHOTS=['locked','closer','slow_push','slow_pull','gentle_drift'];
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),smooth=x=>{x=cl(x);return x*x*(3-2*x)};
const rnd=(i)=>{const x=Math.sin(i*127.1+78.233)*43758.5453;return x-Math.floor(x);};
export function speakerMotion(name,u,duration){
  const p=smooth(Math.max(0,u)/Math.max(.9,duration||4));
  switch(name){
    case 'closer':return {zoom:1.075,x:0};
    case 'slow_push':return {zoom:1+.075*p,x:0};
    case 'slow_pull':return {zoom:1.075-.075*p,x:0};
    case 'gentle_drift':return {zoom:1.055,x:23*(p-.5)};
    default:return {zoom:1,x:0};
  }
}
export function brollFrame(asset,time,start=0){
  if(!asset||!Number.isFinite(asset.fps)||!Number.isInteger(asset.frames)||asset.frames<1)return 0;
  return Math.min(asset.frames-1,Math.max(0,Math.floor((Math.max(0,time-start))*asset.fps+1e-6)));
}
export function drawBroll(g,img,w,h){
  // Local prepared footage is portrait; still cover defensively.
  const k=Math.max(w/img.width,h/img.height);
  g.save();g.drawImage(img,(w-img.width*k)/2,(h-img.height*k)/2,img.width*k,img.height*k);
  const r=g.createLinearGradient(0,0,0,h);r.addColorStop(0,'rgba(3,8,7,.86)');r.addColorStop(.29,'rgba(3,8,7,.34)');r.addColorStop(.52,'rgba(3,8,7,0)');r.addColorStop(.78,'rgba(3,8,7,.08)');r.addColorStop(1,'rgba(3,8,7,.62)');g.fillStyle=r;g.fillRect(0,0,w,h);g.restore();
}
export function decorativeOverlay(g,id,t,w,h,light='#e6c47f'){
  if(!OVERLAYS.includes(id))return;
  g.save();
  if(id==='dust'){
    g.globalCompositeOperation='screen';
    for(let i=0;i<34;i++){const x=((rnd(i*3)*w+Math.sin(t*.22+i)*35+w)%w),y=((rnd(i*3+1)*h-t*(14+20*rnd(i+51)))%h+h)%h,r=1+3*rnd(i+89);
      g.globalAlpha=.08+.17*rnd(i+9);g.fillStyle=light;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();}
  }else if(id==='mist'){
    for(let i=0;i<3;i++){const x=w*(.2+.3*i)+Math.sin(t*.15+i)*140,y=h*(.68+i*.10),r=g.createRadialGradient(x,y,8,x,y,w*.72);r.addColorStop(0,'rgba(158,189,183,.10)');r.addColorStop(1,'rgba(158,189,183,0)');g.fillStyle=r;g.fillRect(0,0,w,h);}
  }else if(id==='light_leak'){
    g.globalCompositeOperation='screen';g.globalAlpha=.12+Math.sin(t*.7)*.04;const x=w*(.04+.045*Math.sin(t*.35)),r=g.createRadialGradient(x,h*.32,5,x,h*.32,w*.78);r.addColorStop(0,light);r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,w,h);
  }else if(id==='rays'){
    g.globalCompositeOperation='screen';
    for(let i=0;i<4;i++){const x=w*(.04+i*.035),r=g.createLinearGradient(x,0,x+w*.9,h);r.addColorStop(0,'rgba(255,237,191,.10)');r.addColorStop(1,'rgba(255,237,191,0)');g.fillStyle=r;g.beginPath();g.moveTo(x,-10);g.lineTo(x+35,-10);g.lineTo(x+w*(.85+i*.05),h);g.lineTo(x+w*.55,h);g.fill();}
  }else if(id==='grain'){
    g.globalAlpha=.055;g.fillStyle='#eee6d7';for(let i=0;i<80;i++){const n=i+Math.floor(t*24)*97;g.fillRect(rnd(n)*w,rnd(n+500)*h,2+rnd(n+200)*3,1);}
  }
  g.restore();
}
export function speakerComposite(g,img,layout,w,h,{head,light='#e6c47f',motion={zoom:1,x:0},crop,cardRect}={}){
  g.save();
  // Intentional portrait layout: top text safe band, world in the middle,
  // speaker anchored in lower region. The card is a distinct inset not a
  // replacement background. Cutout is a transparent original speaker.
  const gradient=g.createLinearGradient(0,h*.36,0,h*.93);
  gradient.addColorStop(0,'rgba(3,8,7,0)');gradient.addColorStop(.73,'rgba(3,8,7,.50)');gradient.addColorStop(1,'rgba(3,8,7,.85)');
  g.fillStyle=gradient;g.fillRect(0,h*.36,w,h*.64);
  if(layout==='speaker_cutout'){
    const s=.72,iw=w*s,ih=h*s,hx=head?.[0]??w*.5,hy=head?.[1]??h*.24;
    const x=cl(w*.5-hx*s,-iw*.30,w-iw*.70),y=cl(h*.58-hy*s,h*.24,h*.70);
    // The surrounding gradient gives contrast. Alpha from the prepared
    // original remains untouched; no face regeneration or invented body.
    g.drawImage(img,x,y,iw,ih);
  }else{
    const cw=cardRect?.w??w*.63,ch=cardRect?.h??h*.29,x=cardRect?.x??(w-cw)/2,y=cardRect?.y??h*.57,rad=28;
    g.save();g.shadowColor='rgba(0,0,0,.70)';g.shadowBlur=36;g.fillStyle='#111';g.beginPath();g.roundRect(x,y,cw,ch,rad);g.fill();g.restore();
    g.save();g.beginPath();g.roundRect(x,y,cw,ch,rad);g.clip();
    const source=crop||[0,0,img.width,img.height];const [sx,sy,sw,sh]=source,k=Math.min(cw/sw,ch/sh)*motion.zoom;
    const dw=sw*k,dh=sh*k;g.drawImage(img,sx,sy,sw,sh,x+(cw-dw)/2+motion.x*.35,y+(ch-dh)/2,dw,dh);g.restore();
    g.strokeStyle=light;g.lineWidth=3;g.globalAlpha=.7;g.beginPath();g.roundRect(x+1,y+1,cw-2,ch-2,rad);g.stroke();
  }
  g.restore();
}
export function textContrast(g,w,h){
  g.save();const r=g.createLinearGradient(0,0,0,h*.44);r.addColorStop(0,'rgba(3,8,7,.90)');r.addColorStop(.62,'rgba(3,8,7,.64)');r.addColorStop(1,'rgba(3,8,7,0)');g.fillStyle=r;g.fillRect(0,0,w,h*.44);g.restore();
}
