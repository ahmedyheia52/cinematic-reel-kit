// V10 lightweight editorial motion layer. Canvas 2D only; no new runtime dependency.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const RED='#C8102E',BURGUNDY='#3A0714',CREAM='#F2EBDD',INK='#171416',MUTED='#B9AE9C';
function line(g,x1,y1,x2,y2,color=RED,w=2,a=1){g.save();g.globalAlpha=a;g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.restore()}
function circle(g,x,y,r,color=RED,w=3,a=1,fill=false){g.save();g.globalAlpha=a;g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.arc(x,y,r,0,Math.PI*2);if(fill){g.fillStyle=color;g.fill()}else g.stroke();g.restore()}
function ruler(g,x,y,width,t,color=INK){line(g,x,y,x+width,y,color,2,.75);for(let i=0;i<=40;i++){let xx=x+width*i/40,h=i%5===0?24:10;line(g,xx,y-h/2,xx,y+h/2,i%5===0?RED:color,i%5===0?2:1,.6)}let p=ease(t)*width;circle(g,x+p,y,12,RED,2,1,true);line(g,x+p,y+12,x+p,y+38,RED,2,.9)}
function dots(g,t){for(let i=0;i<34;i++){let x=65+(i*137)%950,y=260+((i*83)%1350),phase=(t*1.1+i*.37)%1,r=2+4*phase;circle(g,x,y,r,i%3?RED:CREAM,1,.12+.5*phase,true)}}
function editorial(g,s,t,u){const kind=s.visualStyle||'cinematic_3d';if(!['editorial_motion','infographic_motion','speaker_focus','hybrid'].includes(kind))return;
 const p=clamp(u/Math.max(.8,(s._e-s._t)),0,1),enter=ease(p/.22),exit=1-ease((p-.84)/.16);g.save();g.globalAlpha=clamp(enter*exit);
 // fine editorial frame and moving registration marks
 line(g,58,172,1022,172,kind==='infographic_motion'?INK:RED,2,.55);line(g,58,1748,1022,1748,INK,1,.28);
 for(let i=0;i<9;i++){let x=80+i*115;line(g,x,164,x,180,INK,1,.42)}
 if(kind==='speaker_focus'){
   const x=155,y=420,w=770,h=930,k=42;
   for(const [xx,yy,sx,sy] of [[x,y,1,1],[x+w,y,-1,1],[x,y+h,1,-1],[x+w,y+h,-1,-1]]){line(g,xx,yy,xx+sx*k,yy,RED,4,.82);line(g,xx,yy,xx,yy+sy*k,RED,4,.82)}
   circle(g,540,885,238,CREAM,1,.35);circle(g,540,885,244,RED,2,.55);
 }
 if(kind==='editorial_motion'||kind==='hybrid'){
   const r=210+Math.sin(p*Math.PI)*14;circle(g,540,890,r,RED,5,.75);circle(g,540,890,r+18,RED,1,.5);
   for(let i=0;i<56;i++){let a=i*Math.PI*2/56;let major=i%4===0;let r1=r+25,r2=r+(major?52:36);line(g,540+Math.cos(a)*r1,890+Math.sin(a)*r1,540+Math.cos(a)*r2,890+Math.sin(a)*r2,major?RED:INK,major?3:1,.65)}
   // restrained floating registration dots
   for(let i=0;i<7;i++){let a=i*Math.PI*2/7+p*.3;circle(g,540+Math.cos(a)*(r+65),890+Math.sin(a)*(r+65),3,RED,1,.75,true)}
 }
 if(kind==='infographic_motion'||kind==='hybrid'){
   ruler(g,135,1510,810,p,INK);
   const base=1130;for(let i=0;i<5;i++){let amp=22+((i*13)%35),y=base+i*25;g.save();g.globalAlpha=.34;g.strokeStyle=i===2?RED:INK;g.lineWidth=1.4;g.beginPath();for(let x=0;x<=810;x+=8){let yy=y+Math.sin(x*.018+i*.7+p*4)*amp*(.3+p*.7);if(x===0)g.moveTo(135+x,yy);else g.lineTo(135+x,yy)}g.stroke();g.restore()}
 }
 if(kind==='editorial_motion')dots(g,p);
 g.restore();
}
export {editorial};
